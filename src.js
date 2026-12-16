timesteps = []
headers = []
columns = {}
currentXValues = []
curveStyles = {}

var COLOR_OPTIONS = [
	{ label: "Automático", value: "" },
	{ label: "Azul", value: "#1f77b4" },
	{ label: "Rojo", value: "#d62728" },
	{ label: "Verde", value: "#2ca02c" },
	{ label: "Naranja", value: "#ff7f0e" },
	{ label: "Violeta", value: "#9467bd" },
	{ label: "Negro", value: "#111111" },
	{ label: "Cian", value: "#17becf" },
	{ label: "Magenta", value: "#e377c2" },
	{ label: "Marrón", value: "#8c564b" }
]

var WIDTH_OPTIONS = [1, 2, 3, 4, 5]

var SIZE_OPTIONS = [
	{ label: "Compacto (640 × 420)", w: 640, h: 420 },
	{ label: "Estándar (850 × 500)", w: 850, h: 500 },
	{ label: "Panorámico HD (1100 × 600)", w: 1100, h: 600 },
	{ label: "Full HD (1400 × 750)", w: 1400, h: 750 },
	{ label: "Cuadrado (750 × 750)", w: 750, h: 750 }
]

var SMOOTH_WINDOWS = [5, 9, 15, 21, 31, 51, 101, 201]

function injectCustomStyles() {
	if (document.getElementById("lammps-custom-ui-style")) return
	var style = document.createElement("style")
	style.id = "lammps-custom-ui-style"
	style.innerHTML = [
		".lp-panel { background: #f8f9fa; border: 1px solid #d0d7de; border-radius: 6px; padding: 10px 14px; margin: 10px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 13px; color: #1f2328; }",
		".lp-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 6px 0; }",
		".lp-row + .lp-row { border-top: 1px solid #e5e8eb; margin-top: 4px; padding-top: 8px; }",
		".lp-group { display: inline-flex; align-items: center; gap: 6px; }",
		".lp-label { font-weight: 600; color: #333; }",
		".lp-panel select, .lp-panel input[type='text'] { padding: 3px 6px; border: 1px solid #bfc6ce; border-radius: 4px; background: #fff; font-size: 13px; }",
		".lp-btn { padding: 4px 10px; border: 1px solid #bfc6ce; border-radius: 4px; background: #fff; cursor: pointer; font-size: 12px; font-weight: 600; color: #1f2328; }",
		".lp-btn:hover { background: #eef1f4; }",
		".lp-btn-primary { background: #0969da; color: #fff; border-color: #0969da; }",
		".lp-btn-primary:hover { background: #0757b8; }",
		".lp-cols { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; }",
		".lp-chk { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; user-select: none; }",
		"#summary { font-family: monospace; font-size: 13px; margin-top: 8px; line-height: 1.5; }"
	].join("\n")
	document.head.appendChild(style)
}

createColumns = function() {
	columns = {}
	for (var i = 0; i < headers.length; i++) {
		var values = []
		for (var j = 0; j < timesteps.length; j++) {
			if (timesteps[j][i] === undefined) {
				console.log("Missing entry at row " + j + ", col " + i)
			}
			values.push(timesteps[j][i])
		}
		columns[headers[i]] = values
	}
}

parse = function(text) {
	var arrayOfLines = text.match(/[^\r\n]+/g)
	if (!arrayOfLines) return
	var nextLineIsHeader = false
	var nextLineIsData = false
	var currentLineIsLastDataLine = false
	var entryNumber = -1

	for (var i = 0; i < arrayOfLines.length; i++) {
		var line = arrayOfLines[i]
		if (line.indexOf("Memory usage per processor =") > -1 || line.indexOf("Per MPI rank memory allocation") > -1) {
			nextLineIsHeader = true
			continue
		}

		if (nextLineIsData && i < arrayOfLines.length - 1) {
			var nextLine = arrayOfLines[i + 1]
			if (nextLine.indexOf("Loop time of ") > -1) {
				currentLineIsLastDataLine = true
			}
		}

		if (nextLineIsHeader) {
			var words = line.trim().split(/[ ]+/)
			if (headers.length > 0) {
				for (var j = 0; j < words.length; j++) {
					if (words[j] !== headers[j]) {
						timesteps = []
						break
					}
				}
			}
			headers = words
			nextLineIsHeader = false
			nextLineIsData = true
			continue
		}

		if (nextLineIsData) {
			entryNumber += 1
			var dataWords = line.trim().split(/[ ]+/)
			if (dataWords.length !== headers.length) {
				console.log("Skipping entry number ", entryNumber)
				continue
			}
			var values = []
			for (var k = 0; k < dataWords.length; k++) {
				values.push(parseFloat(dataWords[k]))
			}
			timesteps.push(values)
		}

		if (currentLineIsLastDataLine) {
			nextLineIsData = false
			currentLineIsLastDataLine = false
		}
	}
}

function savitzkyGolay(y, windowSize) {
	var n = y.length
	var w = windowSize % 2 === 0 ? windowSize + 1 : windowSize
	if (n < 5 || w < 5) return y.slice()
	var m = Math.floor(w / 2)
	var out = new Array(n)

	for (var i = 0; i < n; i++) {
		var localM = Math.min(m, i, n - 1 - i)
		if (localM < 2) {
			out[i] = y[i]
			continue
		}
		var denom = (2 * localM - 1) * (2 * localM + 1) * (2 * localM + 3)
		var sum = 0
		for (var k = -localM; k <= localM; k++) {
			var weight = 3 * (3 * localM * localM + 3 * localM - 1 - 5 * k * k) / denom
			sum += weight * y[i + k]
		}
		out[i] = sum
	}
	return out
}

function movingAverage(y, windowSize) {
	var n = y.length
	if (n < 2 || windowSize < 2) return y.slice()
	var half = Math.floor(windowSize / 2)
	var out = new Array(n)

	for (var i = 0; i < n; i++) {
		var start = Math.max(0, i - half)
		var end = Math.min(n - 1, i + half)
		var sum = 0
		var count = 0
		for (var j = start; j <= end; j++) {
			sum += y[j]
			count++
		}
		out[i] = sum / count
	}
	return out
}

function applySmoothing(y) {
	var modeEl = document.getElementById("smoothMode")
	var winEl = document.getElementById("smoothWindow")
	var mode = modeEl ? modeEl.value : "none"
	var win = winEl ? parseInt(winEl.value, 10) : 15
	if (mode === "sg") return savitzkyGolay(y, win)
	if (mode === "ma") return movingAverage(y, win)
	return null
}

function getSelectedSize() {
	var sizeEl = document.getElementById("plotSize")
	var idx = sizeEl ? parseInt(sizeEl.value, 10) : 1
	return SIZE_OPTIONS[idx] || SIZE_OPTIONS[1]
}

function syncStyleControls() {
	var colEl = document.getElementById("styleCol")
	var colorEl = document.getElementById("styleColor")
	var widthEl = document.getElementById("styleWidth")
	if (!colEl || !colorEl || !widthEl) return

	var col = colEl.value
	var st = curveStyles[col] || { color: "", width: 2 }
	colorEl.value = st.color || ""
	widthEl.value = String(st.width || 2)
}

function onCurveStyleChange() {
	var colEl = document.getElementById("styleCol")
	var colorEl = document.getElementById("styleColor")
	var widthEl = document.getElementById("styleWidth")
	if (!colEl || !colorEl || !widthEl) return

	var col = colEl.value
	curveStyles[col] = {
		color: colorEl.value,
		width: parseInt(widthEl.value, 10) || 2
	}
	updateChart()
}

var hasPlottedOnce = false
updateChart = function() {
	var inputEl = document.getElementById("input")
	if (inputEl) {
		localStorage.setItem('input', inputEl.value)
	}

	var xaxis = document.getElementById("xaxis")
	var yaxis2El = document.getElementById("yaxis2")
	var rightCol = yaxis2El ? yaxis2El.value : ""

	var isXLog = document.getElementById("xlog") && document.getElementById("xlog").checked
	var isYLog = document.getElementById("ylog") && document.getElementById("ylog").checked
	var isY2Log = document.getElementById("y2log") && document.getElementById("y2log").checked
	var showGrid = document.getElementById("showgrid") ? document.getElementById("showgrid").checked : true

	var smoothMode = document.getElementById("smoothMode") ? document.getElementById("smoothMode").value : "none"
	var smoothDisplay = document.getElementById("smoothDisplay") ? document.getElementById("smoothDisplay").value : "both"

	currentXValues = []
	if (xaxis.value === "linenumber") {
		var len = headers.length > 0 && columns[headers[0]] ? columns[headers[0]].length : 0
		for (var i = 0; i < len; i++) {
			currentXValues.push(i)
		}
	} else {
		currentXValues = columns[xaxis.value] || []
	}

	var datasets = []
	var leftTitles = []

	function pushSeriesTraces(header, axisId) {
		var rawY = columns[header]
		if (!rawY) return
		var st = curveStyles[header] || { color: "", width: 2 }
		var lineStyle = { width: st.width }
		if (st.color) lineStyle.color = st.color

		var suffix = axisId === "y2" ? " [Der.]" : ""
		var smoothedY = smoothMode !== "none" ? applySmoothing(rawY) : null

		if (!smoothedY) {
			datasets.push({
				x: currentXValues,
				y: rawY,
				name: header + suffix,
				yaxis: axisId,
				type: "scatter",
				mode: "lines",
				line: lineStyle
			})
		} else {
			if (smoothDisplay === "both") {
				var rawLine = { width: 1 }
				if (st.color) rawLine.color = st.color
				datasets.push({
					x: currentXValues,
					y: rawY,
					name: header + " (raw)" + suffix,
					yaxis: axisId,
					type: "scatter",
					mode: "lines",
					opacity: 0.32,
					line: rawLine
				})
			}
			datasets.push({
				x: currentXValues,
				y: smoothedY,
				name: header + " (smooth)" + suffix,
				yaxis: axisId,
				type: "scatter",
				mode: "lines",
				line: lineStyle
			})
		}
	}

	for (var header in columns) {
		if (columnEnabled(header) && header !== rightCol) {
			leftTitles.push(header)
			pushSeriesTraces(header, "y")
		}
	}

	if (rightCol && columns[rightCol]) {
		pushSeriesTraces(rightCol, "y2")
	}

	updateSummary()

	var dims = getSelectedSize()
	var plotDiv = document.getElementById("PlotlyTest")
	plotDiv.style.width = dims.w + "px"
	plotDiv.style.height = dims.h + "px"

	var xAxisTitle = xaxis.value === "linenumber" ? "Line number" : xaxis.value
	var layout = {
		width: dims.w,
		height: dims.h,
		paper_bgcolor: "#ffffff",
		plot_bgcolor: "#ffffff",
		margin: { t: 25, r: rightCol ? 75 : 30, b: 55, l: 65 },
		xaxis: {
			title: xAxisTitle,
			type: isXLog ? "log" : "linear",
			showgrid: showGrid,
			zeroline: false
		},
		yaxis: {
			title: leftTitles.length === 1 ? leftTitles[0] : "",
			type: isYLog ? "log" : "linear",
			showgrid: showGrid,
			zeroline: false
		},
		legend: { orientation: "h", y: 1.08 }
	}

	if (rightCol && columns[rightCol]) {
		layout.yaxis2 = {
			title: rightCol,
			overlaying: "y",
			side: "right",
			type: isY2Log ? "log" : "linear",
			showgrid: false,
			zeroline: false
		}
	}

	Plotly.newPlot("PlotlyTest", datasets, layout, {
		displayModeBar: true,
		responsive: false,
		modeBarButtonsToRemove: ["sendDataToCloud", "hoverCompareCartesian"]
	})

	if (!hasPlottedOnce) {
		plotDiv.on("plotly_relayout", function(eventdata) {
			var xmin = eventdata["xaxis.range[0]"]
			var xmax = eventdata["xaxis.range[1]"]
			var xlogCheck = document.getElementById("xlog")
			if (xlogCheck && xlogCheck.checked) {
				if (xmin !== undefined) xmin = Math.pow(10, xmin)
				if (xmax !== undefined) xmax = Math.pow(10, xmax)
			}
			updateSummary(xmin, xmax)
		})
	}
	hasPlottedOnce = true
}

columnEnabled = function(header) {
	var chk = document.getElementById("chk_" + header)
	if (chk && chk.checked) return true

	var inputEl = document.getElementById("input")
	if (!inputEl) return false
	var inputWords = inputEl.value.trim().split(/[ ]+/)
	for (var i = 0; i < inputWords.length; i++) {
		if (header.toLowerCase() === inputWords[i].toLowerCase()) {
			return true
		}
	}
	return false
}

updateSummary = function(xmin, xmax) {
	var summaryHtml = ""
	var yaxis2El = document.getElementById("yaxis2")
	var rightCol = yaxis2El ? yaxis2El.value : ""

	for (var header in columns) {
		if (columnEnabled(header) || header === rightCol) {
			var sum = 0
			var sumSquared = 0
			var count = 0
			var colData = columns[header]
			for (var i = 0; i < colData.length; i++) {
				if (xmin !== undefined && currentXValues[i] < xmin) continue
				if (xmax !== undefined && xmax < currentXValues[i]) continue

				count += 1
				sum += colData[i]
				sumSquared += colData[i] * colData[i]
			}

			if (count > 0) {
				var mean = sum / count
				var meanSquared = sumSquared / count
				var variance = Math.max(0, meanSquared - mean * mean)
				var tag = header === rightCol ? " [Der.]" : ""
				summaryHtml += "<b>" + header + tag + "</b>: Mean = " + mean.toFixed(4)
				summaryHtml += " &nbsp;|&nbsp; Stddev = " + Math.sqrt(variance).toFixed(4) + "<br>"
			}
		}
	}
	setContents("summary", summaryHtml)
}

function exportCSV(mode) {
	if (!headers || headers.length === 0 || timesteps.length === 0) {
		alert("Primero cargá un archivo log de LAMMPS válido.")
		return
	}

	var csvLines = []

	if (mode === "all") {
		csvLines.push(headers.join(","))
		for (var r = 0; r < timesteps.length; r++) {
			csvLines.push(timesteps[r].join(","))
		}
		triggerDownload(csvLines.join("\n"), "lammps_log_completo.csv", "text/csv;charset=utf-8;")
		return
	}

	// Modo "plotted": eje X + columnas activas + eje Y derecho (y columnas suavizadas si están activas)
	var xaxisEl = document.getElementById("xaxis")
	var xName = xaxisEl ? xaxisEl.value : "linenumber"
	var yaxis2El = document.getElementById("yaxis2")
	var rightCol = yaxis2El ? yaxis2El.value : ""
	var smoothMode = document.getElementById("smoothMode") ? document.getElementById("smoothMode").value : "none"

	var selectedCols = []
	for (var i = 0; i < headers.length; i++) {
		var h = headers[i]
		if ((columnEnabled(h) || h === rightCol) && selectedCols.indexOf(h) === -1) {
			selectedCols.push(h)
		}
	}

	if (selectedCols.length === 0) {
		alert("Seleccioná al menos una columna para exportar.")
		return
	}

	var outHeaders = [xName === "linenumber" ? "LineNumber" : xName]
	var seriesArrays = [currentXValues]

	for (var c = 0; c < selectedCols.length; c++) {
		var colName = selectedCols[c]
		outHeaders.push(colName)
		seriesArrays.push(columns[colName])

		if (smoothMode !== "none") {
			outHeaders.push(colName + "_smooth")
			seriesArrays.push(applySmoothing(columns[colName]))
		}
	}

	csvLines.push(outHeaders.join(","))
	var nRows = seriesArrays[0].length
	for (var row = 0; row < nRows; row++) {
		var rowVals = []
		for (var colIdx = 0; colIdx < seriesArrays.length; colIdx++) {
			rowVals.push(seriesArrays[colIdx][row])
		}
		csvLines.push(rowVals.join(","))
	}

	triggerDownload(csvLines.join("\n"), "lammps_graficado.csv", "text/csv;charset=utf-8;")
}

function triggerDownload(content, filename, mimeType) {
	var blob = new Blob([content], { type: mimeType })
	var url = URL.createObjectURL(blob)
	var link = document.createElement("a")
	link.href = url
	link.download = filename
	document.body.appendChild(link)
	link.click()
	document.body.removeChild(link)
	URL.revokeObjectURL(url)
}

function downloadPlotImage(format) {
	var dims = getSelectedSize()
	Plotly.downloadImage("PlotlyTest", {
		format: format,
		width: dims.w,
		height: dims.h,
		scale: 2,
		filename: "lammps_grafico"
	})
}

createMenu = function() {
	injectCustomStyles()

	var html = '<div class="lp-panel">'

	// FILA 1: Ejes X/Y2, Selección de columnas y Exportación CSV
	html += '<div class="lp-row">'
	html += '<span class="lp-group"><span class="lp-label">Eje X:</span> <select id="xaxis" onchange="updateChart()"><option value="linenumber">Line number</option>'
	for (var i = 0; i < headers.length; i++) {
		html += '<option value="' + headers[i] + '">' + headers[i] + '</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group"><span class="lp-label">Eje Y derecho (2° eje):</span> <select id="yaxis2" onchange="updateChart()"><option value="">Ninguno</option>'
	for (var i = 0; i < headers.length; i++) {
		html += '<option value="' + headers[i] + '">' + headers[i] + '</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group">'
	html += '<button type="button" class="lp-btn lp-btn-primary" onclick="exportCSV(\'plotted\')">Descargar CSV (Graficado)</button>'
	html += '<button type="button" class="lp-btn" onclick="exportCSV(\'all\')">Descargar CSV (Log completo)</button>'
	html += '</span>'
	html += '</div>'

	// FILA 1B: Checkboxes de columnas + filtro rápido Properties
	html += '<div class="lp-row">'
	html += '<div class="lp-cols">'
	for (var i = 0; i < headers.length; i++) {
		html += '<label class="lp-chk"><input id="chk_' + headers[i] + '" type="checkbox" onchange="updateChart()" value="' + headers[i] + '"> ' + headers[i] + '</label>'
	}
	html += '<button type="button" class="lp-btn" onclick="clearSelection()">Limpiar</button>'
	html += '<span class="lp-group" title="Escribí nombres de columnas separados por espacios"><span class="lp-label">Properties:</span> <input id="input" type="text" size="18" onchange="updateChart()" /></span>'
	html += '</div>'
	html += '</div>'

	// FILA 2: Escalas Log, Grilla, Tamaño de ventana y Exportar PNG/JPG
	html += '<div class="lp-row">'
	html += '<label class="lp-chk"><input id="xlog" type="checkbox" onchange="updateChart()"> Log X</label>'
	html += '<label class="lp-chk"><input id="ylog" type="checkbox" onchange="updateChart()"> Log Y (izq.)</label>'
	html += '<label class="lp-chk"><input id="y2log" type="checkbox" onchange="updateChart()"> Log Y2 (der.)</label>'
	html += '<label class="lp-chk"><input id="showgrid" type="checkbox" checked onchange="updateChart()"> Grilla (Grid)</label>'

	html += '<span class="lp-group"><span class="lp-label">Tamaño:</span> <select id="plotSize" onchange="updateChart()">'
	for (var s = 0; s < SIZE_OPTIONS.length; s++) {
		var sel = s === 1 ? ' selected' : ''
		html += '<option value="' + s + '"' + sel + '>' + SIZE_OPTIONS[s].label + '</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group">'
	html += '<button type="button" class="lp-btn" onclick="downloadPlotImage(\'png\')">Descargar PNG</button>'
	html += '<button type="button" class="lp-btn" onclick="downloadPlotImage(\'jpeg\')">Descargar JPG</button>'
	html += '</span>'
	html += '</div>'

	// FILA 3: Estilo por curva (color / grosor) y Suavizado (Savitzky-Golay / Moving Average)
	html += '<div class="lp-row">'
	html += '<span class="lp-group"><span class="lp-label">Estilo curva:</span> <select id="styleCol" onchange="syncStyleControls()">'
	for (var i = 0; i < headers.length; i++) {
		html += '<option value="' + headers[i] + '">' + headers[i] + '</option>'
	}
	html += '</select>'

	html += '<select id="styleColor" onchange="onCurveStyleChange()">'
	for (var c = 0; c < COLOR_OPTIONS.length; c++) {
		html += '<option value="' + COLOR_OPTIONS[c].value + '">' + COLOR_OPTIONS[c].label + '</option>'
	}
	html += '</select>'

	html += '<select id="styleWidth" onchange="onCurveStyleChange()">'
	for (var w = 0; w < WIDTH_OPTIONS.length; w++) {
		var wSel = WIDTH_OPTIONS[w] === 2 ? ' selected' : ''
		html += '<option value="' + WIDTH_OPTIONS[w] + '"' + wSel + '>Grosor ' + WIDTH_OPTIONS[w] + ' px</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group"><span class="lp-label">Suavizado:</span> <select id="smoothMode" onchange="updateChart()">'
	html += '<option value="none">Desactivado</option>'
	html += '<option value="sg">Savitzky-Golay (cuadrático)</option>'
	html += '<option value="ma">Promedio móvil</option>'
	html += '</select>'

	html += '<span class="lp-label">Ventana:</span> <select id="smoothWindow" onchange="updateChart()">'
	for (var sw = 0; sw < SMOOTH_WINDOWS.length; sw++) {
		var swSel = SMOOTH_WINDOWS[sw] === 15 ? ' selected' : ''
		html += '<option value="' + SMOOTH_WINDOWS[sw] + '"' + swSel + '>' + SMOOTH_WINDOWS[sw] + ' pts</option>'
	}
	html += '</select>'

	html += '<select id="smoothDisplay" onchange="updateChart()">'
	html += '<option value="both">Original + Suavizada</option>'
	html += '<option value="only">Solo suavizada</option>'
	html += '</select></span>'
	html += '</div>'

	html += '</div>'

	setContents("menu", html)

	if (localStorage.getItem("input")) {
		document.getElementById("input").value = localStorage.getItem("input")
	}
	syncStyleControls()
}

clearSelection = function() {
	for (var header in columns) {
		var chk = document.getElementById("chk_" + header)
		if (chk) chk.checked = false
	}
	var yaxis2El = document.getElementById("yaxis2")
	if (yaxis2El) yaxis2El.value = ""
	var inputEl = document.getElementById("input")
	if (inputEl) inputEl.value = ""

	updateChart()
}

function setContents(id, html) {
	document.getElementById(id).innerHTML = html
}

function addContent(id, html) {
	document.getElementById(id).innerHTML += html
}
