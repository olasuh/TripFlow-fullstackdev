import { useLanguage } from "../../lib/i18n/language";
import { useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { Modal } from "./Modal";
export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = "Konfirmasi", destructive = false, }) {
  const { t: tr } = useLanguage();
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(false);
    const inFlight = useRef(false);
    async function confirm() {
        if (inFlight.current) return;
        inFlight.current = true;
        setError(false);
        setPending(true);
        try {
            await onConfirm();
            onClose();
        }
        catch {
            setError(true);
        }
        finally {
            inFlight.current = false;
            setPending(false);
        }
    }
    return (<Modal open={open} onClose={onClose} title={title} description={description} closeDisabled={pending}>
      {error && (<p role="alert" className="mb-4 text-sm text-red-700 dark:text-red-300">{tr("Tindakan gagal diproses. Silakan coba lagi.")}</p>)}
      <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
        <Button variant="ghost" disabled={pending} onClick={onClose}>{tr("Batal")}</Button>
        <Button variant={destructive ? "danger" : "primary"} loading={pending} onClick={() => void confirm()}>
          {tr(confirmLabel)}
        </Button>
      </div>
    </Modal>);
}
