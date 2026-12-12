import { useEffect, useRef } from 'react'

type Props = { question: string; yes: string; no: string; onYes: () => void; onNo: () => void }

/** Geri alınamayan işlemler için onay penceresi; Esc vazgeçer, odak önce "vazgeç"te. */
export default function Confirm({ question, yes, no, onYes, onNo }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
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
