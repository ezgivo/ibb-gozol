import { useLayoutEffect, useRef } from 'react'

type Props = { question: string; yes: string; no: string; onYes: () => void; onNo: () => void }

/** Geri alınamayan işlemler için onay penceresi; Esc vazgeçer, odak önce "vazgeç"te. */
export default function Confirm({ question, yes, no, onYes, onNo }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog?.open) dialog?.showModal()
    // Kapatmak odağı pencereyi açan düğmeye geri verir.
    return () => dialog?.close()
  }, [])

  return (
    <dialog ref={ref} aria-label={question} onCancel={onNo}>
      <p>{question}</p>
      <div className="row">
        <button type="button" onClick={onNo}>{no}</button>
        <button type="button" className="danger" onClick={onYes}>{yes}</button>
      </div>
    </dialog>
  )
}
