// Loaded only when someone clicks a download button, so these libraries are not in the main bundle.

const safeName = (invoiceNumber: string) => invoiceNumber.replace(/[^A-Za-z0-9_-]/g, '')

function save(href: string, filename: string) {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

const capture = async (node: HTMLElement) => {
  const { toPng } = await import('html-to-image')
  // pixelRatio 2 keeps text sharp when zoomed or printed
  return toPng(node, { pixelRatio: 2, backgroundColor: '#ffffff', cacheBust: true })
}

export async function downloadImage(node: HTMLElement, invoiceNumber: string) {
  save(await capture(node), `${safeName(invoiceNumber)}.png`)
}

export async function downloadPdf(node: HTMLElement, invoiceNumber: string) {
  const dataUrl = await capture(node)
  const { jsPDF } = await import('jspdf')

  const img = new Image()
  img.src = dataUrl
  await img.decode()

  const pdf = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageW = pdf.internal.pageSize.getWidth()
  const pageH = pdf.internal.pageSize.getHeight()
  const margin = 24
  const width = pageW - margin * 2
  const height = (img.height * width) / img.width

  if (height <= pageH - margin * 2) {
    pdf.addImage(dataUrl, 'PNG', margin, margin, width, height)
  } else {
    // A very long invoice is shrunk to fit on the single page rather than cut off.
    const scale = (pageH - margin * 2) / height
    pdf.addImage(dataUrl, 'PNG', (pageW - width * scale) / 2, margin, width * scale, height * scale)
  }
  pdf.save(`${safeName(invoiceNumber)}.pdf`)
}
