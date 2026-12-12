import base64
import json
from types import SimpleNamespace

import anthropic
import httpx2
import pytest
from fastapi.testclient import TestClient

import assist
import iett
import main
from config import Settings
from prompts import ASSIST_SYSTEM, DURAK_TEKLIFI, PROFIL
from schemas import ModelTurn
from sessions import IDLE_SECONDS, store

JPEG = b"\xff\xd8\xff" + b"frame"
client = TestClient(main.app)


def turn(**values) -> ModelTurn:
    base = {"metin": "Bir bank var.", "devam_sorusu": "Çevreyi anlatayım mı?", "oneri": "yok",
            "kritik_mi": False, "guven": "yuksek", "zor_mu": False}  # fmt: skip
    return ModelTurn(**{**base, **values})


class FakeClient:
    """messages.parse çağrılarını kaydeder; sıradaki yanıtı döner."""

    def __init__(self, *replies):
        self.replies = list(replies)
        self.calls = []
        self.messages = self

    def parse(self, **kwargs):
        self.calls.append(kwargs)
        reply = self.replies.pop(0) if self.replies else turn()
        if callable(reply):
            reply = reply(kwargs)
        if isinstance(reply, Exception):
            raise reply
        if isinstance(reply, SimpleNamespace):
            return reply
        content = [SimpleNamespace(type="text", text=reply.model_dump_json())] if reply else []
        return SimpleNamespace(stop_reason="end_turn" if reply else "refusal", parsed_output=reply, content=content)


@pytest.fixture(autouse=True)
def reset(monkeypatch):
    monkeypatch.setattr(assist, "settings", Settings(_env_file=None, anthropic_api_key="x"))
    main._hits.clear()


def use(monkeypatch, *replies) -> FakeClient:
    fake = FakeClient(*replies)
    monkeypatch.setattr(assist, "get_client", lambda: fake)
    return fake


def start(data=JPEG, content_type="image/jpeg"):
    return client.post("/assist/start", files={"image": ("a.jpg", data, content_type)})


def ask(session_id, soru="Başka ne var?", data=JPEG):
    return client.post(f"/assist/{session_id}/ask", files={"image": ("a.jpg", data, "image/jpeg")}, data={"soru": soru})


def test_mock_mode(monkeypatch):
    monkeypatch.setattr(assist, "settings", Settings(_env_file=None, anthropic_api_key=""))
    body = start().json()
    assert (body["mock"], body["model"], body["oneri"]) == (True, "mock", "sikayet")
    assert ask(body["session_id"]).status_code == 200


def test_history_and_newest_image(monkeypatch):
    fake = use(monkeypatch)
    session_id = start().json()["session_id"]
    newest = JPEG + b"2"
    assert ask(session_id, data=newest).status_code == 200
    messages = fake.calls[1]["messages"]
    assert [m["role"] for m in messages] == ["user", "assistant", "user"]
    assert messages[0]["content"] == "Ne görüyorsun?"
    assert "Bir bank var." in messages[1]["content"]
    image, text = messages[2]["content"]
    assert base64.b64decode(image["source"]["data"]) == newest
    assert text["text"] == "[Konum: bilinmiyor]\nBaşka ne var?"
    assert json.dumps(messages).count('"image"') == 1


def test_location_reaches_model(monkeypatch):
    fake = use(monkeypatch)
    konum = {"lat": 41.0369, "lng": 28.985, "dogruluk_m": 12.4, "adres": "Taksim, Beyoğlu"}
    response = client.post(
        "/assist/start", files={"image": ("a.jpg", JPEG, "image/jpeg")}, data={"konum": json.dumps(konum)}
    )
    assert response.status_code == 200
    text = fake.calls[0]["messages"][-1]["content"][1]["text"]
    assert text.startswith("[Konum: Taksim, Beyoğlu (yaklaşık 12 m sapma)]")
    assert "41.03" not in text


def test_bad_location_is_ignored(monkeypatch):
    fake = use(monkeypatch)
    session_id = start().json()["session_id"]
    response = client.post(
        f"/assist/{session_id}/ask",
        files={"image": ("a.jpg", JPEG, "image/jpeg")},
        data={"soru": "Neredeyim?", "konum": '{"lat": 999}'},
    )
    assert response.status_code == 200
    assert fake.calls[1]["messages"][-1]["content"][1]["text"].startswith("[Konum: bilinmiyor]")


def test_profile_adapts_system_prompt(monkeypatch):
    fake = use(monkeypatch, turn(zor_mu=True))
    image = {"image": ("a.jpg", JPEG, "image/jpeg")}
    session_id = client.post("/assist/start", files=image, data={"profil": "colour,zzz-yok"}).json()["session_id"]
    for call in fake.calls:  # Haiku ve Sonnet
        assert PROFIL["colour"] in call["system"]
        assert "zzz-yok" not in call["system"]
        assert PROFIL["skip"] not in call["system"]
    response = client.post(f"/assist/{session_id}/ask", files=image, data={"soru": "Bu ne?", "profil": "central,tunnel"})
    assert response.status_code == 200
    system = fake.calls[-1]["system"]
    assert PROFIL["central"] in system and PROFIL["tunnel"] in system and PROFIL["colour"] not in system


@pytest.mark.parametrize(
    ("profil", "expected"), [("total,colour", None), ("skip,colour", "skip"), ("uydurma", "skip"), (None, "skip")]
)
def test_profile_total_skip_and_none(monkeypatch, profil, expected):
    fake = use(monkeypatch)
    data = {"profil": profil} if profil else {}
    client.post("/assist/start", files={"image": ("a.jpg", JPEG, "image/jpeg")}, data=data)
    system = fake.calls[0]["system"]
    assert PROFIL["colour"] not in system
    assert (PROFIL[expected] in system) if expected else (system == ASSIST_SYSTEM)


def test_zor_escalates(monkeypatch):
    fake = use(monkeypatch, turn(zor_mu=True), turn(metin="Ayrıntılı yanıt."))
    body = start().json()
    assert [c["model"] for c in fake.calls] == ["claude-haiku-5-5", "claude-sonnet-5-5"]
    assert (body["model"], body["metin"]) == ("claude-sonnet-5-5", "Ayrıntılı yanıt.")


def test_kritik_adds_ibb_offer(monkeypatch):
    use(monkeypatch, turn(kritik_mi=True), turn(metin="Bu bir ilaç kutusu."))
    body = start().json()
    assert body["kritik_mi"] is True
    assert body["oneri"] == "ibb_ara"
    assert body["devam_sorusu"].endswith(" " + assist.IBB_TEKLIFI)
    assert assist.TRAFIK_UYARISI not in body["metin"]


def test_traffic_warning(monkeypatch):
    use(monkeypatch)
    session_id = start().json()["session_id"]
    body = ask(session_id, soru="Karşıya geçebilir miyim?").json()
    assert body["metin"].endswith(assist.TRAFIK_UYARISI)
    assert (body["kritik_mi"], body["oneri"]) == (True, "ibb_ara")


def test_refusal(monkeypatch):
    use(monkeypatch, None)
    response = start()
    assert response.status_code == 200
    assert response.json()["guven"] == "dusuk"


def test_api_error_is_502(monkeypatch):
    use(monkeypatch, anthropic.APIConnectionError(request=httpx2.Request("POST", "https://x")))
    response = start()
    assert response.status_code == 502
    assert "ulaşılamadı" in response.json()["mesaj"]


def test_keeps_six_frames(monkeypatch):
    use(monkeypatch)
    session_id = start().json()["session_id"]
    for index in range(6):
        ask(session_id, data=JPEG + bytes([index]))
    frames = store.get(session_id).frames
    assert len(frames) == 6
    assert frames[0] == JPEG + bytes([0])


def test_expired_and_unknown_session(monkeypatch):
    use(monkeypatch)
    session_id = start().json()["session_id"]
    store.get(session_id).last_seen -= IDLE_SECONDS + 1
    for missing in (session_id, "yok"):
        response = ask(missing)
        assert response.status_code == 404
        assert response.json()["mesaj"]


@pytest.mark.parametrize(
    ("data", "status"),
    [
        (b"GIF89a", 415),
        (b"", 400),
        (JPEG + b"0" * main.MAX_IMAGE_BYTES, 413),
        (JPEG + b"0" * main.MAX_BODY_BYTES, 413),
    ],
    ids=["type", "empty", "image-too-big", "body-too-big"],
)
def test_bad_upload(monkeypatch, data, status):
    fake = use(monkeypatch)
    response = start(data)
    assert response.status_code == status
    assert response.json()["mesaj"]
    assert not fake.calls


def test_missing_field_and_blank_question(monkeypatch):
    use(monkeypatch)
    assert client.post("/assist/start").status_code == 400
    session_id = start().json()["session_id"]
    assert ask(session_id, soru="  ").status_code == 400


def test_rate_limit(monkeypatch):
    use(monkeypatch)
    for _ in range(main.RATE_LIMIT):
        assert start().status_code == 200
    assert start().status_code == 429


def tool_use(name="iett_gelen_otobusler", id="toolu_1", **args):
    block = SimpleNamespace(type="tool_use", id=id, name=name, input=args)
    return SimpleNamespace(stop_reason="tool_use", parsed_output=None, content=[block])


@pytest.fixture
def fake_iett(monkeypatch):
    """İETT'ye istek gitmez: tek durak, 500T 4 dakikada. Sunucu araçları açık."""
    monkeypatch.setattr(assist, "settings", Settings(_env_file=None, anthropic_api_key="x", iett_server_tools=True))
    iett.reset()
    asked = []

    def arrivals(durak, hat=None):
        asked.append((durak, hat))
        return {"durak": durak, "varislar": [{"hat": "500T", "dakika": 4, "yon": "TUZLA"}], "uyarilar": [],
                "cumle": "500T 4 dakika sonra geliyor.", "eksik": False}  # fmt: skip

    stop = {"kod": "1", "ad": "MECİDİYEKÖY", "yon": "TUZLA", "lat": 41.0, "lng": 29.0}
    monkeypatch.setattr(iett, "arrivals", arrivals)
    monkeypatch.setattr(iett, "stops", lambda: {"1": stop})
    monkeypatch.setattr(iett, "nearby", lambda lat, lng: [{"kod": "1", "ad": stop["ad"], "yon": "TUZLA", "mesafe_m": 40}])
    monkeypatch.setattr(iett, "load_index", lambda: {"1": ["500T"]})
    yield asked
    iett.reset()


def tool_results(call) -> list[dict]:
    return call["messages"][-1]["content"]


def answer_from_tool(call):
    return turn(metin=json.loads(tool_results(call)[0]["content"])["cumle"])


def test_tool_result_reaches_second_call(monkeypatch, fake_iett):
    fake = use(monkeypatch, tool_use(durak_adi="mecidiyeköy", hat="500T"), answer_from_tool)
    body = start().json()
    assert body["metin"] == "500T 4 dakika sonra geliyor."
    assert fake_iett == [("1", "500T")]
    assert len(fake.calls) == 2
    assert [t["name"] for t in fake.calls[0]["tools"]] == ["iett_yakin_duraklar", "iett_gelen_otobusler"]
    assistant, results = fake.calls[1]["messages"][-2:]
    assert assistant["role"] == "assistant" and assistant["content"][0].id == "toolu_1"
    assert results["content"][0]["tool_use_id"] == "toolu_1"


def test_two_tool_calls_at_most_and_shared_with_sonnet(monkeypatch, fake_iett):
    fake = use(
        monkeypatch,
        tool_use("iett_yakin_duraklar"),
        tool_use(id="toolu_2", durak_kodu="1"),
        turn(zor_mu=True),
        tool_use(id="toolu_3", durak_kodu="1"),  # Sonnet aynısını ister: önbellekten.
        tool_use(id="toolu_4", durak_kodu="2"),  # Üçüncü yeni çağrı: reddedilir.
        turn(),
    )
    konum = json.dumps({"lat": 41.0, "lng": 29.0})
    response = client.post("/assist/start", files={"image": ("a.jpg", JPEG, "image/jpeg")}, data={"konum": konum})
    assert response.status_code == 200
    assert "500T" in tool_results(fake.calls[1])[0]["content"]
    assert fake.calls[2]["tool_choice"] == {"type": "none"}
    assert "tool_choice" not in fake.calls[3]
    assert fake_iett == [("1", None)]
    assert tool_results(fake.calls[5])[0]["is_error"] is True
    assert fake.calls[5]["tool_choice"] == {"type": "none"}


@pytest.mark.parametrize(
    ("metin", "uyari"),
    [
        ("Trafik yoğun, 500T aracı 4 dakika sonra geliyor.", False),
        ("500T 4 dakika sonra geliyor. Soldan bir araç yaklaşıyor.", True),
        ("500T 4 dakika sonra geliyor, durak için karşıya geç.", True),
    ],
)
def test_bus_answer_and_traffic_warning(monkeypatch, fake_iett, metin, uyari):
    use(monkeypatch, tool_use(durak_kodu="1"), turn(metin=metin))
    session_id = store.create().id
    body = ask(session_id, soru="500T aracı ne zaman gelir?").json()
    assert (assist.TRAFIK_UYARISI in body["metin"]) is uyari
    assert (body["oneri"] == "ibb_ara") is uyari


def test_iett_unreachable_is_tool_error(monkeypatch, fake_iett):
    def down(durak, hat=None):
        raise iett.IettError(iett.ULASILAMADI)

    monkeypatch.setattr(iett, "arrivals", down)
    fake = use(monkeypatch, tool_use(durak_kodu="1"), turn())
    assert start().status_code == 200
    assert tool_results(fake.calls[1])[0] == {
        "type": "tool_result", "tool_use_id": "toolu_1", "content": iett.ULASILAMADI, "is_error": True
    }  # fmt: skip


def test_stop_offer_only_with_location_and_reachable_iett(monkeypatch, fake_iett):
    fake = use(monkeypatch)
    image = {"image": ("a.jpg", JPEG, "image/jpeg")}
    konum = {"konum": json.dumps({"lat": 41.0, "lng": 29.0})}
    client.post("/assist/start", files=image)
    client.post("/assist/start", files=image, data=konum)
    monkeypatch.setattr(iett, "unreachable", lambda: True)
    client.post("/assist/start", files=image, data=konum)
    assert [DURAK_TEKLIFI in c["system"] for c in fake.calls] == [False, True, False]


def test_wire_tool_loop(monkeypatch, fake_iett):
    """Gerçek SDK: araç şeması, düşünme bloğu ve tool_result isteğe doğru yazılır."""
    bodies = []
    replies = [
        ([{"type": "thinking", "thinking": "", "signature": "s"},
          {"type": "text", "text": "Otobüslere bakıyorum."},
          {"type": "tool_use", "id": "toolu_1", "name": "iett_gelen_otobusler", "input": {"durak_kodu": "1"}}],
         "tool_use"),
        ([{"type": "text", "text": turn(metin="500T 4 dakika sonra.").model_dump_json()}], "end_turn"),
    ]  # fmt: skip

    def handler(request):
        bodies.append(json.loads(request.content))
        content, stop_reason = replies.pop(0)
        return httpx2.Response(200, json={
            "id": "msg_1", "type": "message", "role": "assistant", "model": "claude-haiku-5-5", "content": content,
            "stop_reason": stop_reason, "stop_sequence": None, "usage": {"input_tokens": 1, "output_tokens": 1},
        })  # fmt: skip

    http_client = httpx2.Client(transport=httpx2.MockTransport(handler))
    sdk = anthropic.Anthropic(api_key="x", base_url="https://api.test", http_client=http_client)
    monkeypatch.setattr(assist, "get_client", lambda: sdk)
    assert start().json()["metin"] == "500T 4 dakika sonra."
    assistant, results = bodies[1]["messages"][-2:]
    assert [b["type"] for b in assistant["content"]] == ["thinking", "text", "tool_use"]
    assert "parsed_output" not in assistant["content"][1]
    assert results["content"][0]["type"] == "tool_result"
    assert bodies[1]["output_config"]["format"]["type"] == "json_schema"


def test_wire_request(monkeypatch):
    bodies = []

    def handler(request):
        bodies.append(json.loads(request.content))
        return httpx2.Response(200, json={
            "id": "msg_1", "type": "message", "role": "assistant", "model": "claude-haiku-5-5",
            "content": [{"type": "text", "text": turn().model_dump_json()}],
            "stop_reason": "end_turn", "stop_sequence": None, "usage": {"input_tokens": 1, "output_tokens": 1},
        })  # fmt: skip

    http_client = httpx2.Client(transport=httpx2.MockTransport(handler))
    sdk = anthropic.Anthropic(api_key="x", base_url="https://api.test", http_client=http_client)
    monkeypatch.setattr(assist, "get_client", lambda: sdk)
    assert start().json()["metin"] == "Bir bank var."
    body = bodies[0]
    assert body["model"] == "claude-haiku-5-5"
    assert body["messages"][-1]["content"][0]["source"]["media_type"] == "image/jpeg"
    assert body["messages"][-1]["content"][0]["type"] == "image"
    assert body["output_config"]["format"]["type"] == "json_schema"


DATA = {
    "durak": {"kod": "1", "ad": "MECİDİYEKÖY", "yon": "TUZLA", "mesafe_m": 40},
    "varislar": [{"hat": "500T", "dakika": 4, "yaklasik": True, "yon": "TUZLA"}],
    "uyarilar": ["500T'nin 15.20 seferi iptal."],
}


def ask_with_data(data, soru="500T ne zaman gelir?"):
    return client.post(
        f"/assist/{store.create().id}/ask",
        files={"image": ("a.jpg", JPEG, "image/jpeg")},
        data={"soru": soru, "iett": json.dumps(data)},
    )


@pytest.fixture
def no_iett_calls(monkeypatch):
    def forbidden(*args, **kwargs):
        raise AssertionError("server called İETT")

    for name in ("arrivals", "nearby", "stops", "load_index", "unreachable", "alerts"):
        monkeypatch.setattr(iett, name, forbidden)
    monkeypatch.setattr(iett.httpx, "post", forbidden)


@pytest.mark.parametrize("server_tools", [False, True])
def test_phone_data_reaches_model_without_iett_call(monkeypatch, no_iett_calls, server_tools):
    monkeypatch.setattr(
        assist, "settings", Settings(_env_file=None, anthropic_api_key="x", iett_server_tools=server_tools)
    )
    answer = "500T yaklaşık 4 dakika sonra geliyor. 500T'nin 15.20 seferi iptal."
    fake = use(monkeypatch, turn(metin=answer))
    body = ask_with_data(DATA).json()
    assert body["metin"] == answer
    assert "tools" not in fake.calls[0]
    assert "[İETT verisi: " in fake.calls[0]["messages"][-1]["content"][1]["text"]
    assert '"dakika":4' in fake.calls[0]["messages"][-1]["content"][1]["text"]


@pytest.mark.parametrize(
    "metin",
    [
        "500T 7 dakika sonra geliyor.",
        "500T yaklaşık 4 dakika, sonraki 12 dk sonra.",
        "500T on dakika sonra geliyor.",
        "500T 16.45'te gelir.",
        "500T 1 saat sonra gelir.",
        "500T 12, sonra 4 dakika sonra geliyor.",
        "500T 7 ya da 4 dakikaya gelir.",
        "500T 7-4 dakika içinde gelir.",
        "500T 4 ile 9 dk arasında gelir.",
        "500T yedi veya 4 dakikaya gelir.",
        "500T altmış dakika sonra gelir.",
        "500T saat on beşte gelir.",
        "500T saat 15'te gelir.",
    ],
)
def test_time_absent_from_data_is_never_said(monkeypatch, no_iett_calls, metin):
    use(monkeypatch, turn(metin=metin))
    body = ask_with_data(DATA).json()
    assert body["metin"] == "500T yaklaşık 4 dakika sonra geliyor. 500T'nin 15.20 seferi iptal."
    assert body["kritik_mi"] is False


def test_data_error_speaks_the_short_sentence(monkeypatch, no_iett_calls):
    use(monkeypatch, turn(metin="500T 5 dakika sonra gelir."))
    body = ask_with_data({"hata": iett.ULASILAMADI}).json()
    assert (body["metin"], body["devam_sorusu"]) == (iett.ULASILAMADI, "")


def test_server_tools_off_by_default(monkeypatch, no_iett_calls):
    assert Settings(_env_file=None).iett_server_tools is False
    fake = use(monkeypatch)
    assert start().status_code == 200
    assert "tools" not in fake.calls[0]
    assert "iett_gelen_otobusler" not in fake.calls[0]["system"]


@pytest.mark.parametrize(("kod", "expected"), [(" 301341 ", "301341"), ("durak 5", None), (None, None)])
def test_stop_code_from_sign(monkeypatch, kod, expected):
    use(monkeypatch, turn(durak_kodu=kod))
    assert start().json()["durak_kodu"] == expected


def test_broken_phone_data_is_ignored(monkeypatch):
    fake = use(monkeypatch)
    assert ask_with_data({"varislar": [{"hat": "500T"}]}).status_code == 200
    assert "İETT verisi" not in fake.calls[0]["messages"][-1]["content"][1]["text"]


@pytest.mark.parametrize(
    "metin",
    [
        "500T, 4 dakika sonra geliyor.",
        "500T ve 4 dakika sonra bir sonraki.",
        "Saat 2 yönünde durak var, 500T yaklaşık 4 dakika sonra geliyor.",
    ],
)
def test_line_numbers_and_directions_are_not_times(monkeypatch, no_iett_calls, metin):
    use(monkeypatch, turn(metin=metin))
    assert ask_with_data(DATA).json()["metin"] == metin
