import { useMemo, useRef, useState } from 'react'
import { Camera, ImageOff, Trash2, UploadCloud } from 'lucide-react'
import Button from '../ui/Button'

const ACCEPTED = 'image/jpeg,image/png,image/webp'
const MAX_SIZE_BYTES = 5 * 1024 * 1024

interface Props {
  value: string | null
  onChange: (value: string | null) => void
  onRemove: () => void
}

export default function AccountPhotoEditor({ value, onChange, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(value)

  const currentSource = useMemo(() => preview ?? value, [preview, value])

  const validateFile = (file?: File | null) => {
    if (!file) return false
    if (!ACCEPTED.split(',').includes(file.type)) {
      setError('Format non pris en charge. Utilisez JPEG, PNG ou WebP.')
      return false
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError('La photo est trop volumineuse. La taille maximale est de 5 Mo.')
      return false
    }
    setError(null)
    return true
  }

  const handleFile = (file?: File | null) => {
    if (!file || !validateFile(file)) return
    const reader = new FileReader()
    reader.onload = () => {
      const nextValue = typeof reader.result === 'string' ? reader.result : null
      setPreview(nextValue)
      onChange(nextValue)
    }
    reader.readAsDataURL(file)
  }

  const clearPreview = () => {
    setPreview(null)
    onChange(null)
    onRemove()
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="grid size-24 place-items-center overflow-hidden rounded-full border border-slate-200 bg-slate-100 text-2xl font-bold text-slate-700">
          {currentSource ? <img src={currentSource} alt="Prévisualisation de la photo de profil" className="size-full object-cover" /> : <span>?</span>}
        </div>
        <div className="space-y-2">
          <Button type="button" variant="secondary" className="inline-flex items-center gap-2" onClick={() => inputRef.current?.click()}>
            <UploadCloud size={16} /> {value ? 'Modifier la photo' : 'Ajouter une photo'}
          </Button>
          <input ref={inputRef} type="file" accept={ACCEPTED} className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
          {currentSource && (
            <div className="flex gap-2">
              <Button type="button" variant="secondary" className="inline-flex items-center gap-2" onClick={() => inputRef.current?.click()}>
                <Camera size={16} /> Prévisualiser
              </Button>
              <Button type="button" variant="secondary" className="inline-flex items-center gap-2 text-rose-700" onClick={clearPreview}>
                <Trash2 size={16} /> Supprimer
              </Button>
            </div>
          )}
        </div>
      </div>
      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {!currentSource && <p className="flex items-center gap-2 text-sm text-slate-500"><ImageOff size={16} /> Aucun avatar enregistré.</p>}
    </div>
  )
}
