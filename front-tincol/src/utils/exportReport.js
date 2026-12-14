/**
 * exportReport — descarga de reportes en Excel y PDF, 100% en el navegador.
 * Las librerías pesadas (exceljs, jspdf) se cargan solo al exportar,
 * para no engordar el bundle de quien nunca abre los reportes.
 *
 * Formato común de entrada:
 *   {
 *     fileName,                    // sin extensión
 *     title, subtitle,
 *     summary: [{ label, value, type? }],
 *     columns: [{ header, key, type?, width? }],   // type: 'money' | 'int' | undefined (texto)
 *     rows:    [{ [key]: valor }],
 *   }
 */
import { formatPrice } from './formatPrice'

const BRAND = 'Tienda Colmena'

const stamp = () =>
  new Date().toLocaleString('es-BO', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/* ───────────────────────── Excel ───────────────────────── */
export async function exportToExcel({ fileName, sheetName, title, subtitle, summary, columns, rows }) {
  const ExcelJS = (await import('exceljs')).default

  const wb = new ExcelJS.Workbook()
  wb.creator = BRAND
  wb.created = new Date()
  const ws = wb.addWorksheet(sheetName)
  ws.columns = columns.map((c) => ({ key: c.key, width: c.width ?? 16 }))

  ws.addRow([`${BRAND} - ${title}`]).font = { bold: true, size: 14 }
  ws.addRow([subtitle])
  ws.addRow([`Generado: ${stamp()}`])
  ws.addRow([])

  // Resumen: etiqueta + valor (los importes quedan como número, con formato de moneda)
  summary.forEach(({ label, value, type }) => {
    const row = ws.addRow([label, value])
    row.getCell(1).font = { bold: true }
    if (type === 'money') row.getCell(2).numFmt = '"Bs." #,##0.00'
    row.getCell(2).alignment = { horizontal: 'left' }
  })
  ws.addRow([])

  // Encabezados de la tabla
  const header = ws.addRow(columns.map((c) => c.header))
  header.eachCell((cell) => {
    cell.font = { bold: true }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFDE59' } }
    cell.border = { bottom: { style: 'medium' } }
  })

  // Filas
  rows.forEach((r) => {
    const row = ws.addRow(columns.map((c) => r[c.key]))
    columns.forEach((c, i) => {
      if (c.type === 'money') row.getCell(i + 1).numFmt = '"Bs." #,##0.00'
    })
  })

  const buffer = await wb.xlsx.writeBuffer()
  downloadBlob(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${fileName}.xlsx`
  )
}

/* ───────────────────────── PDF ───────────────────────── */
export async function exportToPdf({ fileName, title, subtitle, summary, columns, rows }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
  const margin = 40

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(`${BRAND} - ${title}`, margin, 50)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(subtitle, margin, 68)

  let y = 90
  summary.forEach(({ label, value, type }) => {
    doc.text(`${label}: ${type === 'money' ? formatPrice(value) : value}`, margin, y)
    y += 14
  })

  const alignRight = Object.fromEntries(
    columns.map((c, i) => [i, c.type ? { halign: 'right' } : {}])
  )

  autoTable(doc, {
    startY: y + 8,
    head: [columns.map((c) => c.header)],
    body: rows.map((r) =>
      columns.map((c) => (c.type === 'money' ? formatPrice(r[c.key]) : (r[c.key] ?? '')))
    ),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [255, 222, 89], textColor: 18, fontStyle: 'bold' },
    columnStyles: alignRight,
    margin: { left: margin, right: margin },
  })

  // Pie de página con número de página (se escribe al final, cuando ya se sabe el total)
  const pages = doc.getNumberOfPages()
  const height = doc.internal.pageSize.getHeight()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.text(`Generado: ${stamp()}  -  Página ${i} de ${pages}`, margin, height - 20)
  }

  doc.save(`${fileName}.pdf`)
}