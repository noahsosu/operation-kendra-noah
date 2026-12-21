import { useState } from 'react'
import { compressImageFile } from './imageUtils'

const IMAGE_SLOTS = [
  { id: 'cover', title: 'Cover image', description: 'A main image for the experience.' },
  { id: 'creator', title: 'Your photo', description: 'A small profile image for you.' },
  { id: 'recipient', title: 'Their photo', description: 'A small profile image for the recipient.' },
]

export default function ExperienceImageFields({ images = {}, onChange }) {
  const [busySlot, setBusySlot] = useState('')
  const [errors, setErrors] = useState({})

  async function handleFile(slot, file) {
    if (!file) return
    setErrors((current) => ({ ...current, [slot]: '' }))
    setBusySlot(slot)
    try {
      const dataUrl = await compressImageFile(file)
      onChange({ ...images, [slot]: dataUrl })
    } catch (error) {
      setErrors((current) => ({ ...current, [slot]: error.message || 'Could not process this image.' }))
    } finally {
      setBusySlot('')
    }
  }

  function removeImage(slot) {
    const next = { ...images }
    delete next[slot]
    onChange(next)
    setErrors((current) => ({ ...current, [slot]: '' }))
  }

  return (
    <section className="image-customisation">
      <div className="image-customisation-heading">
        <span className="platform-kicker">MAKE IT VISUAL</span>
        <h2>Add the pictures for your case file.</h2>
        <p>Choose a cover image, your photo and the other participant’s photo. These images appear in Kevin’s introduction. Images are resized before upload. The image URL is publicly accessible, so only use photos you are comfortable sharing.</p>
      </div>
      <div className="image-slot-grid">
        {IMAGE_SLOTS.map((slot) => (
          <article className={`image-slot image-slot--${slot.id}`} key={slot.id}>
            <div className="image-slot-preview">
              {images[slot.id]
                ? <img src={images[slot.id]} alt={`${slot.title} preview`} />
                : <span aria-hidden="true">{slot.id === 'cover' ? '＋' : '♡'}</span>}
            </div>
            <div className="image-slot-copy">
              <strong>{slot.title}</strong>
              <p>{slot.description}</p>
              <label className="image-upload-button">
                {busySlot === slot.id ? 'Processing…' : images[slot.id] ? 'Replace image' : 'Choose image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={Boolean(busySlot)}
                  onChange={(event) => {
                    handleFile(slot.id, event.target.files?.[0])
                    event.target.value = ''
                  }}
                />
              </label>
              {images[slot.id] && <button type="button" className="text-action text-action--danger" onClick={() => removeImage(slot.id)}>Remove</button>}
              {errors[slot.id] && <p className="image-slot-error" role="alert">{errors[slot.id]}</p>}
            </div>
          </article>
        ))}
      </div>
      <p className="image-storage-note">JPG, PNG or WebP · Maximum source size 5 MB · Resized before upload to keep your experience lightweight.</p>
    </section>
  )
}
