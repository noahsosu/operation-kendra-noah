function loadImage(url) {
  if (!url) return Promise.resolve(null)
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}

function drawAvatar(context, image, label, x, y, size, fill) {
  context.save()
  context.beginPath()
  context.arc(x, y, size / 2, 0, Math.PI * 2)
  context.fillStyle = fill
  context.fill()
  context.clip()
  if (image) {
    context.drawImage(image, x - size / 2, y - size / 2, size, size)
  } else {
    context.fillStyle = '#fffaf5'
    context.font = '600 76px Georgia, serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText((label || '?').trim().slice(0, 1).toUpperCase(), x, y + 4)
  }
  context.restore()
}

function drawWrappedText(context, value, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = String(value || '').split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const word of words) {
    const candidate = line ? line + ' ' + word : word
    if (context.measureText(candidate).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }
  if (line) lines.push(line)
  lines.slice(0, maxLines).forEach((item, index) => context.fillText(item, x, y + index * lineHeight))
}

export async function downloadResultImage({
  score,
  title,
  creatorName,
  participantName,
  creatorImageUrl,
  participantImageUrl,
  summary,
  options = {},
  filename,
}) {
  const settings = {
    showScore: options.showScore !== false,
    showNames: options.showNames !== false,
    showPictures: options.showPictures !== false,
    showSummary: options.showSummary !== false,
    showBranding: options.showBranding !== false,
  }
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 630
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Your browser could not prepare the result image.')

  const [creatorImage, participantImage] = settings.showPictures
    ? await Promise.all([loadImage(creatorImageUrl), loadImage(participantImageUrl)])
    : [null, null]

  context.fillStyle = '#f6f0e9'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.strokeStyle = '#d8c9bd'
  context.lineWidth = 2
  context.strokeRect(28, 28, canvas.width - 56, canvas.height - 56)

  context.fillStyle = '#76535a'
  context.font = '600 17px Arial, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'alphabetic'
  context.fillText('CONNECTION THEORY · A COMPATIBILITY CASE FILE', 600, 88)

  context.fillStyle = '#2d2026'
  context.font = '500 42px Georgia, serif'
  drawWrappedText(context, title || 'A connection worth investigating', 600, 154, 850, 48, 2)

  if (settings.showPictures) {
    drawAvatar(context, creatorImage, creatorName, 270, 340, 154, '#805765')
    drawAvatar(context, participantImage, participantName, 930, 340, 154, '#9a886d')
  }

  if (settings.showScore) {
    context.fillStyle = '#7b344b'
    context.font = '600 112px Georgia, serif'
    context.textAlign = 'center'
    context.fillText(Number.isFinite(score) ? score + '%' : '—', 600, 365)
    context.fillStyle = '#806e70'
    context.font = '600 15px Arial, sans-serif'
    context.fillText('ANSWER ALIGNMENT', 600, 398)
  } else {
    context.fillStyle = '#7b344b'
    context.font = '500 36px Georgia, serif'
    context.fillText('A closer look at your connection', 600, 355)
  }

  if (settings.showNames) {
    context.fillStyle = '#34262c'
    context.font = '600 23px Arial, sans-serif'
    context.textAlign = 'center'
    context.fillText(creatorName || 'Creator', 270, 455)
    context.fillText(participantName || 'Participant', 930, 455)
    context.fillStyle = '#8c7c7c'
    context.font = '14px Arial, sans-serif'
    context.fillText('CREATOR', 270, 480)
    context.fillText('PARTICIPANT', 930, 480)
  }

  if (settings.showSummary && summary) {
    context.fillStyle = '#66565a'
    context.font = 'italic 19px Georgia, serif'
    context.textAlign = 'center'
    drawWrappedText(context, summary, 600, 525, 850, 26, 2)
  }

  if (settings.showBranding) {
    context.fillStyle = '#8a7375'
    context.font = '600 13px Arial, sans-serif'
    context.textAlign = 'center'
    context.fillText('SOME CONNECTIONS ARE WORTH INVESTIGATING.', 600, 588)
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('The result image could not be created.')
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const safeName = (filename || title || 'connection-theory-result')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  link.href = objectUrl
  link.download = (safeName || 'connection-theory-result') + '.png'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(objectUrl)
}
