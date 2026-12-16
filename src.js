timesteps = []
headers = []
columns = {}
currentXValues = []
curveStyles = {}

var PRESETS_STORAGE_KEY = "lammps_plotter_presets_v2"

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

var DASH_OPTIONS = [
	{ label: "Continua", value: "solid" },
	{ label: "Rayas", value: "dash" },
	{ label: "Punteada", value: "dot" },
	{ label: "Raya-punto", value: "dashdot" },
	{ label: "Rayas largas", value: "longdash" }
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
var TITLE_FONT_SIZES = [12, 14, 16, 18, 20, 22, 24, 28]
var TICK_FONT_SIZES = [10, 12, 13, 14, 16, 18, 20, 24]
var LEGEND_FONT_SIZES = [10, 12, 13, 14, 16, 18, 20, 22]

var LEGEND_POSITIONS = [
	{ label: "Arriba afuera (horizontal)", value: "top-out" },
	{ label: "Abajo afuera (horizontal)", value: "bottom-out" },
	{ label: "Derecha afuera (vertical)", value: "right-out" },
	{ label: "Arriba derecha (dentro)", value: "top-right" },
	{ label: "Arriba izquierda (dentro)", value: "top-left" },
	{ label: "Centro derecha (dentro)", value: "center-right" },
	{ label: "Centro izquierda (dentro)", value: "center-left" },
	{ label: "Centro (dentro)", value: "center" },
	{ label: "Abajo derecha (dentro)", value: "bottom-right" },
	{ label: "Abajo izquierda (dentro)", value: "bottom-left" },
	{ label: "Ocultar leyenda", value: "none" }
]

function injectCustomStyles() {
	if (document.getElementById("lammps-custom-ui-style")) return
	var style = document.createElement("style")
	style.id = "lammps-custom-ui-style"
	style.innerHTML = [
		".lp-panel { background: #f8f9fa; border: 1px solid #d0d7de; border-radius: 6px; padding: 10px 14px; margin: 10px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 13px; color: #1f2328; }",
		".lp-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 6px 0; }",
		".lp-row + .lp-row { border-top: 1px solid #e5e8eb; margin-top: 4px; padding-top: 8px; }",
		".lp-group { display: inline-flex; align-items: center; gap: 5px; }",
		".lp-label { font-weight: 600; color: #333; }",
		".lp-panel select, .lp-panel input[type='text'] { padding: 3px 6px; border: 1px solid #bfc6ce; border-radius: 4px; background: #fff; font-size: 13px; }",
		".lp-btn { padding: 4px 10px; border: 1px solid #bfc6ce; border-radius: 4px; background: #fff; cursor: pointer; font-size: 12px; font-weight: 600; color: #1f2328; }",
		".lp-btn:hover { background: #eef1f4; }",
		".lp-btn-primary { background: #0969da; color: #fff; border-color: #0969da; }",
		".lp-btn-primary:hover { background: #0757b8; }",
		".lp-btn-success { background: #1a7f37; color: #fff; border-color: #1a7f37; }",
		".lp-btn-success:hover { background: #14632a; }",
		".lp-btn-danger { color: #cf222e; border-color: #d0d7de; }",
		".lp-btn-danger:hover { background: #ffebe9; border-color: #cf222e; }",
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
	var dashEl = document.getElementById("styleDash")
	var colorEl = document.getElementById("styleColor")
	var widthEl = document.getElementById("styleWidth")
	if (!colEl || !dashEl || !colorEl || !widthEl) return

	var col = colEl.value
	var st = curveStyles[col] || { color: "", width: 2, dash: "solid" }
	dashEl.value = st.dash || "solid"
	colorEl.value = st.color || ""
	widthEl.value = String(st.width || 2)
}

function onCurveStyleChange() {
	var colEl = document.getElementById("styleCol")
	var dashEl = document.getElementById("styleDash")
	var colorEl = document.getElementById("styleColor")
	var widthEl = document.getElementById("styleWidth")
	if (!colEl || !dashEl || !colorEl || !widthEl) return

	var col = colEl.value
	curveStyles[col] = {
		dash: dashEl.value || "solid",
		color: colorEl.value,
		width: parseInt(widthEl.value, 10) || 2
	}
	updateChart()
}

function onAxisDropdownChange(changedAxis) {
	var y1El = document.getElementById("yaxis1")
	var y2El = document.getElementById("yaxis2")
	var styleColEl = document.getElementById("styleCol")

	if (styleColEl) {
		if (changedAxis === "y1" && y1El && y1El.value) {
			styleColEl.value = y1El.value
			syncStyleControls()
		} else if (changedAxis === "y2" && y2El && y2El.value) {
			styleColEl.value = y2El.value
			syncStyleControls()
		}
	}
	updateChart()
}

function buildLegendAndMargins(dims, titleFontSize, tickFontSize, legendPos, legendFontSize, hasRightAxis) {
	var xAxisSpace = Math.round(tickFontSize * 1.5 + titleFontSize * 1.7 + 18)
	var yAxisSpace = Math.max(68, Math.round(tickFontSize * 3.2 + titleFontSize * 1.8 + 18))
	var y2AxisSpace = hasRightAxis ? Math.max(72, Math.round(tickFontSize * 3.2 + titleFontSize * 1.8 + 18)) : 28

	var marginT = 28
	var marginB = xAxisSpace
	var marginL = yAxisSpace
	var marginR = y2AxisSpace

	var showLegend = legendPos !== "none"
	var legendCfg = {
		font: { size: legendFontSize }
	}

	if (legendPos === "top-out") {
		var topLegendSpace = Math.round(legendFontSize * 2.2 + 16)
		marginT = Math.max(35, topLegendSpace + 12)
		legendCfg.orientation = "h"
		legendCfg.x = 0.5
		legendCfg.y = 1.02
		legendCfg.xanchor = "center"
		legendCfg.yanchor = "bottom"
	} else if (legendPos === "bottom-out") {
		var bottomLegendSpace = Math.round(legendFontSize * 2.2 + 18)
		marginB = xAxisSpace + bottomLegendSpace
		var plotH = Math.max(150, dims.h - marginT - marginB)
		legendCfg.orientation = "h"
		legendCfg.x = 0.5
		legendCfg.y = -(xAxisSpace / plotH)
		legendCfg.xanchor = "center"
		legendCfg.yanchor = "top"
	} else if (legendPos === "right-out") {
		var rightLegendSpace = Math.max(145, Math.round(legendFontSize * 10 + 30))
		marginR = y2AxisSpace + rightLegendSpace
		var plotW = Math.max(200, dims.w - marginL - marginR)
		legendCfg.orientation = "v"
		legendCfg.x = 1 + ((hasRightAxis ? y2AxisSpace : 10) / plotW)
		legendCfg.y = 1
		legendCfg.xanchor = "left"
		legendCfg.yanchor = "top"
	} else if (legendPos === "top-right") {
		legendCfg.orientation = "v"
		legendCfg.x = 0.98
		legendCfg.y = 0.98
		legendCfg.xanchor = "right"
		legendCfg.yanchor = "top"
		legendCfg.bgcolor = "rgba(255,255,255,0.88)"
		legendCfg.bordercolor = "#222222"
		legendCfg.borderwidth = 1
	} else if (legendPos === "top-left") {
		legendCfg.orientation = "v"
		legendCfg.x = 0.02
		legendCfg.y = 0.98
		legendCfg.xanchor = "left"
		legendCfg.yanchor = "top"
		legendCfg.bgcolor = "rgba(255,255,255,0.88)"
		legendCfg.bordercolor = "#222222"
		legendCfg.borderwidth = 1
	} else if (legendPos === "bottom-right") {
		legendCfg.orientation = "v"
		legendCfg.x = 0.98
		legendCfg.y = 0.02
		legendCfg.xanchor = "right"
		legendCfg.yanchor = "bottom"
		legendCfg.bgcolor = "rgba(255,255,255,0.88)"
		legendCfg.bordercolor = "#222222"
		legendCfg.borderwidth = 1
	} else if (legendPos === "bottom-left") {
		legendCfg.orientation = "v"
		legendCfg.x = 0.02
		legendCfg.y = 0.02
		legendCfg.xanchor = "left"
		legendCfg.yanchor = "bottom"
		legendCfg.bgcolor = "rgba(255,255,255,0.88)"
		legendCfg.bordercolor = "#222222"
		legendCfg.borderwidth = 1
	} else if (legendPos === "bottom-left") {
		legendCfg.orientation = "v"
		legendCfg.x = 0.02
		legendCfg.y = 0.02
		legendCfg.xanchor = "left"
		legendCfg.yanchor = "bottom"
		legendCfg.bgcolor = "rgba(255,255,255,0.88)"
		legendCfg.bordercolor = "#222222"
		legendCfg.borderwidth = 1
	} else if (legendPos === "center-right") {
		legendCfg.orientation = "v"
		legendCfg.x = 0.98
		legendCfg.y = 0.5
		legendCfg.xanchor = "right"
		legendCfg.yanchor = "middle"
		legendCfg.bgcolor = "rgba(255,255,255,0.88)"
		legendCfg.bordercolor = "#222222"
		legendCfg.borderwidth = 1
	} else if (legendPos === "center-left") {
		legendCfg.orientation = "v"
		legendCfg.x = 0.02
		legendCfg.y = 0.5
		legendCfg.xanchor = "left"
		legendCfg.yanchor = "middle"
		legendCfg.bgcolor = "rgba(255,255,255,0.88)"
		legendCfg.bordercolor = "#222222"
		legendCfg.borderwidth = 1
	} else if (legendPos === "center") {
		legendCfg.orientation = "v"
		legendCfg.x = 0.5
		legendCfg.y = 0.5
		legendCfg.xanchor = "center"
		legendCfg.yanchor = "middle"
		legendCfg.bgcolor = "rgba(255,255,255,0.88)"
		legendCfg.bordercolor = "#222222"
		legendCfg.borderwidth = 1
	}
	
	return {
		showlegend: showLegend,
		legend: legendCfg,
		margin: { t: marginT, r: marginR, b: marginB, l: marginL }
	}
}

var hasPlottedOnce = false
updateChart = function() {
	var xaxis = document.getElementById("xaxis")
	var yaxis1El = document.getElementById("yaxis1")
	var yaxis2El = document.getElementById("yaxis2")
	if (!xaxis || !yaxis1El) return

	var y1Col = yaxis1El.value
	var y2Col = yaxis2El ? yaxis2El.value : ""

	var isXLog = document.getElementById("xlog") && document.getElementById("xlog").checked
	var isY1Log = document.getElementById("y1log") && document.getElementById("y1log").checked
	var isY2Log = document.getElementById("y2log") && document.getElementById("y2log").checked
	var showGrid = document.getElementById("showgrid") ? document.getElementById("showgrid").checked : true

	var smoothMode = document.getElementById("smoothMode") ? document.getElementById("smoothMode").value : "none"
	var smoothDisplay = document.getElementById("smoothDisplay") ? document.getElementById("smoothDisplay").value : "both"

	var titleFontSize = document.getElementById("titleFontSize") ? parseInt(document.getElementById("titleFontSize").value, 10) : 16
	var tickFontSize = document.getElementById("tickFontSize") ? parseInt(document.getElementById("tickFontSize").value, 10) : 13
	var legendPos = document.getElementById("legendPos") ? document.getElementById("legendPos").value : "top-out"
	var legendFontSize = document.getElementById("legendFontSize") ? parseInt(document.getElementById("legendFontSize").value, 10) : 13

	var customXEl = document.getElementById("customXTitle")
	var customY1El = document.getElementById("customY1Title")
	var customY2El = document.getElementById("customY2Title")
	var customXTitle = customXEl ? customXEl.value.trim() : ""
	var customY1Title = customY1El ? customY1El.value.trim() : ""
	var customY2Title = customY2El ? customY2El.value.trim() : ""

	var legY1El = document.getElementById("legendY1Text")
	var legY2El = document.getElementById("legendY2Text")
	var legendY1Text = legY1El ? legY1El.value.trim() : ""
	var legendY2Text = legY2El ? legY2El.value.trim() : ""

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

	function pushSeriesTraces(colName, axisId, customLegendText) {
		var rawY = columns[colName]
		if (!rawY) return
		var st = curveStyles[colName] || { color: "", width: 2, dash: "solid" }
		var lineStyle = {
			width: st.width,
			dash: st.dash || "solid"
		}
		if (st.color) lineStyle.color = st.color

		// Leyenda independiente del título del eje: usa texto propio si se definió, o el nombre de la columna
		var traceLabel = customLegendText !== "" ? customLegendText : colName
		var smoothedY = smoothMode !== "none" ? applySmoothing(rawY) : null

		if (!smoothedY) {
			datasets.push({
				x: currentXValues,
				y: rawY,
				name: traceLabel,
				yaxis: axisId,
				type: "scatter",
				mode: "lines",
				line: lineStyle
			})
		} else {
			if (smoothDisplay === "both") {
				var rawLine = { width: 1, dash: "solid" }
				if (st.color) rawLine.color = st.color
				datasets.push({
					x: currentXValues,
					y: rawY,
					name: traceLabel + " (raw)",
					yaxis: axisId,
					type: "scatter",
					mode: "lines",
					opacity: 0.32,
					line: rawLine
				})
				datasets.push({
					x: currentXValues,
					y: smoothedY,
					name: traceLabel + " (smooth)",
					yaxis: axisId,
					type: "scatter",
					mode: "lines",
					line: lineStyle
				})
			} else {
				datasets.push({
					x: currentXValues,
					y: smoothedY,
					name: traceLabel,
					yaxis: axisId,
					type: "scatter",
					mode: "lines",
					line: lineStyle
				})
			}
		}
	}

	var hasLeftAxis = Boolean(y1Col && columns[y1Col])
	var hasRightAxis = Boolean(y2Col && columns[y2Col])

	if (hasLeftAxis) {
		pushSeriesTraces(y1Col, "y", legendY1Text)
	}
	if (hasRightAxis) {
		pushSeriesTraces(y2Col, "y2", legendY2Text)
	}

	updateSummary()

	var dims = getSelectedSize()
	var plotDiv = document.getElementById("PlotlyTest")
	plotDiv.style.width = dims.w + "px"
	plotDiv.style.height = dims.h + "px"

	var defaultXTitle = xaxis.value === "linenumber" ? "Line number" : xaxis.value
	var xAxisTitle = customXTitle !== "" ? customXTitle : defaultXTitle
	var y1AxisTitle = customY1Title !== "" ? customY1Title : (hasLeftAxis ? y1Col : "")
	var y2AxisTitle = customY2Title !== "" ? customY2Title : (hasRightAxis ? y2Col : "")

	var lm = buildLegendAndMargins(dims, titleFontSize, tickFontSize, legendPos, legendFontSize, hasRightAxis)

	var layout = {
		width: dims.w,
		height: dims.h,
		paper_bgcolor: "#ffffff",
		plot_bgcolor: "#ffffff",
		margin: lm.margin,
		showlegend: lm.showlegend,
		legend: lm.legend,
		xaxis: {
			title: { text: xAxisTitle, font: { size: titleFontSize }, standoff: 10 },
			tickfont: { size: tickFontSize },
			type: isXLog ? "log" : "linear",
			showgrid: showGrid,
			gridcolor: "#e6e8eb",
			zeroline: false,
			showline: true,
			linecolor: "#222222",
			linewidth: 1.5,
			mirror: true,
			ticks: "outside",
			ticklen: 5,
			tickwidth: 1.2,
			tickcolor: "#222222"
		},
		yaxis: {
			title: { text: y1AxisTitle, font: { size: titleFontSize }, standoff: 10 },
			tickfont: { size: tickFontSize },
			type: isY1Log ? "log" : "linear",
			showgrid: showGrid,
			gridcolor: "#e6e8eb",
			zeroline: false,
			showline: true,
			linecolor: "#222222",
			linewidth: 1.5,
			mirror: !hasRightAxis,
			ticks: "outside",
			ticklen: 5,
			tickwidth: 1.2,
			tickcolor: "#222222"
		}
	}

	if (hasRightAxis) {
		layout.yaxis2 = {
			title: { text: y2AxisTitle, font: { size: titleFontSize }, standoff: 10 },
			tickfont: { size: tickFontSize },
			overlaying: "y",
			side: "right",
			type: isY2Log ? "log" : "linear",
			showgrid: false,
			zeroline: false,
			showline: true,
			linecolor: "#222222",
			linewidth: 1.5,
			ticks: "outside",
			ticklen: 5,
			tickwidth: 1.2,
			tickcolor: "#222222"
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
	var y1El = document.getElementById("yaxis1")
	var y2El = document.getElementById("yaxis2")
	return Boolean((y1El && y1El.value === header) || (y2El && y2El.value === header))
}

updateSummary = function(xmin, xmax) {
	var summaryHtml = ""
	var y1El = document.getElementById("yaxis1")
	var y2El = document.getElementById("yaxis2")
	var y1Col = y1El ? y1El.value : ""
	var y2Col = y2El ? y2El.value : ""

	var activeList = []
	if (y1Col && columns[y1Col]) activeList.push({ col: y1Col, tag: " [Y1]" })
	if (y2Col && columns[y2Col] && y2Col !== y1Col) activeList.push({ col: y2Col, tag: " [Y2]" })

	for (var idx = 0; idx < activeList.length; idx++) {
		var header = activeList[idx].col
		var tag = activeList[idx].tag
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
			summaryHtml += "<b>" + header + tag + "</b>: Mean = " + mean.toFixed(4)
			summaryHtml += " &nbsp;|&nbsp; Stddev = " + Math.sqrt(variance).toFixed(4) + "<br>"
		}
	}
	setContents("summary", summaryHtml)
}

function sanitizeCsvHeader(text) {
	if (text.indexOf(",") > -1 || text.indexOf('"') > -1) {
		return '"' + text.replace(/"/g, '""') + '"'
	}
	return text
}

function exportCSV(mode) {
	if (!headers || headers.length === 0 || timesteps.length === 0) {
		alert("Primero cargá un archivo log de LAMMPS válido.")
		return
	}

	var csvLines = []

	if (mode === "all") {
		var allHeaders = []
		for (var hIdx = 0; hIdx < headers.length; hIdx++) {
			allHeaders.push(sanitizeCsvHeader(headers[hIdx]))
		}
		csvLines.push(allHeaders.join(","))
		for (var r = 0; r < timesteps.length; r++) {
			csvLines.push(timesteps[r].join(","))
		}
		triggerDownload(csvLines.join("\n"), "lammps_log_completo.csv", "text/csv;charset=utf-8;")
		return
	}

	var xaxisEl = document.getElementById("xaxis")
	var xName = xaxisEl ? xaxisEl.value : "linenumber"
	var y1El = document.getElementById("yaxis1")
	var y2El = document.getElementById("yaxis2")
	var y1Col = y1El ? y1El.value : ""
	var y2Col = y2El ? y2El.value : ""
	var smoothMode = document.getElementById("smoothMode") ? document.getElementById("smoothMode").value : "none"

	var customX = document.getElementById("customXTitle") ? document.getElementById("customXTitle").value.trim() : ""
	var customY1 = document.getElementById("customY1Title") ? document.getElementById("customY1Title").value.trim() : ""
	var customY2 = document.getElementById("customY2Title") ? document.getElementById("customY2Title").value.trim() : ""

	var selectedSeries = []
	if (y1Col && columns[y1Col]) {
		selectedSeries.push({ col: y1Col, label: customY1 || y1Col })
	}
	if (y2Col && columns[y2Col] && y2Col !== y1Col) {
		selectedSeries.push({ col: y2Col, label: customY2 || y2Col })
	}

	if (selectedSeries.length === 0) {
		alert("Seleccioná al menos una columna en Eje Y1 o Eje Y2 para exportar.")
		return
	}

	var defaultX = xName === "linenumber" ? "LineNumber" : xName
	var outHeaders = [sanitizeCsvHeader(customX || defaultX)]
	var seriesArrays = [currentXValues]

	for (var c = 0; c < selectedSeries.length; c++) {
		var colName = selectedSeries[c].col
		var colLabel = selectedSeries[c].label
		outHeaders.push(sanitizeCsvHeader(colLabel))
		seriesArrays.push(columns[colName])

		if (smoothMode !== "none") {
			outHeaders.push(sanitizeCsvHeader(colLabel + "_smooth"))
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

/* ==================== PRESETS ==================== */

function captureCurrentState() {
	var xaxisEl = document.getElementById("xaxis")
	if (!xaxisEl) return null

	var stylesCopy = {}
	for (var key in curveStyles) {
		if (curveStyles.hasOwnProperty(key)) {
			stylesCopy[key] = {
				color: curveStyles[key].color || "",
				width: curveStyles[key].width || 2,
				dash: curveStyles[key].dash || "solid"
			}
		}
	}

	return {
		xaxis: xaxisEl.value,
		yaxis1: document.getElementById("yaxis1") ? document.getElementById("yaxis1").value : "",
		yaxis2: document.getElementById("yaxis2") ? document.getElementById("yaxis2").value : "",
		xlog: document.getElementById("xlog") ? document.getElementById("xlog").checked : false,
		y1log: document.getElementById("y1log") ? document.getElementById("y1log").checked : false,
		y2log: document.getElementById("y2log") ? document.getElementById("y2log").checked : false,
		showgrid: document.getElementById("showgrid") ? document.getElementById("showgrid").checked : true,
		plotSize: document.getElementById("plotSize") ? parseInt(document.getElementById("plotSize").value, 10) : 1,
		smoothMode: document.getElementById("smoothMode") ? document.getElementById("smoothMode").value : "none",
		smoothWindow: document.getElementById("smoothWindow") ? parseInt(document.getElementById("smoothWindow").value, 10) : 15,
		smoothDisplay: document.getElementById("smoothDisplay") ? document.getElementById("smoothDisplay").value : "both",
		customXTitle: document.getElementById("customXTitle") ? document.getElementById("customXTitle").value : "",
		customY1Title: document.getElementById("customY1Title") ? document.getElementById("customY1Title").value : "",
		customY2Title: document.getElementById("customY2Title") ? document.getElementById("customY2Title").value : "",
		legendY1Text: document.getElementById("legendY1Text") ? document.getElementById("legendY1Text").value : "",
		legendY2Text: document.getElementById("legendY2Text") ? document.getElementById("legendY2Text").value : "",
		titleFontSize: document.getElementById("titleFontSize") ? parseInt(document.getElementById("titleFontSize").value, 10) : 16,
		tickFontSize: document.getElementById("tickFontSize") ? parseInt(document.getElementById("tickFontSize").value, 10) : 13,
		legendPos: document.getElementById("legendPos") ? document.getElementById("legendPos").value : "top-out",
		legendFontSize: document.getElementById("legendFontSize") ? parseInt(document.getElementById("legendFontSize").value, 10) : 13,
		curveStyles: stylesCopy
	}
}

function applyStateObject(state, skipUpdate) {
	if (!state) return

	var xaxisEl = document.getElementById("xaxis")
	if (xaxisEl && state.xaxis) {
		if (state.xaxis === "linenumber" || columns[state.xaxis]) {
			xaxisEl.value = state.xaxis
		}
	}

	var yaxis1El = document.getElementById("yaxis1")
	var savedY1 = state.yaxis1 || (Array.isArray(state.checkedCols) && state.checkedCols.length > 0 ? state.checkedCols[0] : "")
	if (yaxis1El) {
		yaxis1El.value = (savedY1 && columns[savedY1]) ? savedY1 : ""
	}

	var yaxis2El = document.getElementById("yaxis2")
	if (yaxis2El) {
		yaxis2El.value = (state.yaxis2 && columns[state.yaxis2]) ? state.yaxis2 : ""
	}

	if (document.getElementById("xlog")) document.getElementById("xlog").checked = Boolean(state.xlog)
	if (document.getElementById("y1log")) {
		document.getElementById("y1log").checked = state.y1log !== undefined ? Boolean(state.y1log) : Boolean(state.ylog)
	}
	if (document.getElementById("y2log")) document.getElementById("y2log").checked = Boolean(state.y2log)
	if (document.getElementById("showgrid")) document.getElementById("showgrid").checked = state.showgrid !== undefined ? Boolean(state.showgrid) : true

	if (document.getElementById("plotSize") && state.plotSize !== undefined) {
		document.getElementById("plotSize").value = String(state.plotSize)
	}
	if (document.getElementById("smoothMode") && state.smoothMode) {
		document.getElementById("smoothMode").value = state.smoothMode
	}
	if (document.getElementById("smoothWindow") && state.smoothWindow) {
		document.getElementById("smoothWindow").value = String(state.smoothWindow)
	}
	if (document.getElementById("smoothDisplay") && state.smoothDisplay) {
		document.getElementById("smoothDisplay").value = state.smoothDisplay
	}
	if (document.getElementById("customXTitle") && state.customXTitle !== undefined) {
		document.getElementById("customXTitle").value = state.customXTitle
	}
	if (document.getElementById("customY1Title")) {
		var savedTitleY1 = state.customY1Title !== undefined ? state.customY1Title : (state.customYTitle || "")
		document.getElementById("customY1Title").value = savedTitleY1
	}
	if (document.getElementById("customY2Title") && state.customY2Title !== undefined) {
		document.getElementById("customY2Title").value = state.customY2Title
	}
	if (document.getElementById("legendY1Text") && state.legendY1Text !== undefined) {
		document.getElementById("legendY1Text").value = state.legendY1Text
	}
	if (document.getElementById("legendY2Text") && state.legendY2Text !== undefined) {
		document.getElementById("legendY2Text").value = state.legendY2Text
	}
	if (document.getElementById("titleFontSize") && state.titleFontSize) {
		document.getElementById("titleFontSize").value = String(state.titleFontSize)
	}
	if (document.getElementById("tickFontSize") && state.tickFontSize) {
		document.getElementById("tickFontSize").value = String(state.tickFontSize)
	}
	if (document.getElementById("legendPos") && state.legendPos) {
		document.getElementById("legendPos").value = state.legendPos
	}
	if (document.getElementById("legendFontSize") && state.legendFontSize) {
		document.getElementById("legendFontSize").value = String(state.legendFontSize)
	}

	if (state.curveStyles && typeof state.curveStyles === "object") {
		curveStyles = {}
		for (var col in state.curveStyles) {
			if (state.curveStyles.hasOwnProperty(col)) {
				curveStyles[col] = {
					color: state.curveStyles[col].color || "",
					width: state.curveStyles[col].width || 2,
					dash: state.curveStyles[col].dash || "solid"
				}
			}
		}
	}

	var styleColEl = document.getElementById("styleCol")
	if (styleColEl && yaxis1El && yaxis1El.value) {
		styleColEl.value = yaxis1El.value
	}
	syncStyleControls()

	if (!skipUpdate) {
		updateChart()
	}
}

function getSavedPresets() {
	try {
		var raw = localStorage.getItem(PRESETS_STORAGE_KEY)
		return raw ? JSON.parse(raw) : {}
	} catch (e) {
		return {}
	}
}

function setSavedPresets(presetsObj) {
	try {
		localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presetsObj))
	} catch (e) {
		alert("No se pudo guardar en localStorage del navegador.")
	}
}

function refreshPresetSelect(selectedName) {
	var sel = document.getElementById("presetSelect")
	if (!sel) return
	var presets = getSavedPresets()
	var names = Object.keys(presets)

	var html = '<option value="">-- Elegir preset --</option>'
	for (var i = 0; i < names.length; i++) {
		var isSel = selectedName && names[i] === selectedName ? " selected" : ""
		html += '<option value="' + names[i].replace(/"/g, "&quot;") + '"' + isSel + '>' + names[i] + '</option>'
	}
	sel.innerHTML = html
}

function saveCurrentPreset() {
	var sel = document.getElementById("presetSelect")
	var defaultName = sel && sel.value ? sel.value : "Estilo LAMMPS"
	var name = prompt("Nombre para guardar este preset:", defaultName)
	if (!name || name.trim() === "") return
	name = name.trim()

	var state = captureCurrentState()
	if (!state) return

	var presets = getSavedPresets()
	presets[name] = state
	setSavedPresets(presets)
	refreshPresetSelect(name)
}

function loadSelectedPreset() {
	var sel = document.getElementById("presetSelect")
	if (!sel || !sel.value) return
	var presets = getSavedPresets()
	if (presets[sel.value]) {
		applyStateObject(presets[sel.value], false)
	}
}

function deleteSelectedPreset() {
	var sel = document.getElementById("presetSelect")
	if (!sel || !sel.value) {
		alert("Seleccioná primero un preset de la lista para borrarlo.")
		return
	}
	var name = sel.value
	if (!confirm('¿Borrar el preset "' + name + '"?')) return
	var presets = getSavedPresets()
	delete presets[name]
	setSavedPresets(presets)
	refreshPresetSelect("")
}

function exportPresetJSON() {
	var state = captureCurrentState()
	if (!state) return
	var sel = document.getElementById("presetSelect")
	var baseName = (sel && sel.value) ? sel.value.replace(/[^a-z0-9_\-]/gi, "_") : "lammps_preset"
	triggerDownload(JSON.stringify(state, null, 2), baseName + ".json", "application/json;charset=utf-8;")
}

function importPresetJSON(event) {
	var file = event.target.files && event.target.files[0]
	if (!file) return
	var reader = new FileReader()
	reader.onload = function(e) {
		try {
			var parsed = JSON.parse(e.target.result)
			var presetName = file.name.replace(/\.json$/i, "")
			var presets = getSavedPresets()
			presets[presetName] = parsed
			setSavedPresets(presets)
			refreshPresetSelect(presetName)
			applyStateObject(parsed, false)
		} catch (err) {
			alert("El archivo JSON del preset no es válido.")
		}
	}
	reader.readAsText(file)
	event.target.value = ""
}

/* ==================== MENU BUILDER ==================== */

createMenu = function() {
	injectCustomStyles()

	var previousState = captureCurrentState()

	// Selección por defecto inteligente en la primera carga
	var defaultX = columns["Step"] ? "Step" : (headers.length > 0 ? headers[0] : "linenumber")
	var defaultY1 = ""
	for (var d = 0; d < headers.length; d++) {
		if (headers[d] !== "Step" && headers[d] !== "Time") {
			defaultY1 = headers[d]
			break
		}
	}
	if (!defaultY1 && headers.length > 0) defaultY1 = headers[0]

	var html = '<div class="lp-panel">'

	// FILA 1: Presets y Exportación CSV
	html += '<div class="lp-row">'
	html += '<span class="lp-group"><span class="lp-label">Presets:</span> '
	html += '<select id="presetSelect" onchange="loadSelectedPreset()"><option value="">-- Elegir preset --</option></select>'
	html += '<button type="button" class="lp-btn lp-btn-success" onclick="saveCurrentPreset()">Guardar</button>'
	html += '<button type="button" class="lp-btn lp-btn-danger" onclick="deleteSelectedPreset()">Borrar</button>'
	html += '<button type="button" class="lp-btn" onclick="exportPresetJSON()" title="Descargar preset para compartir">Exportar .json</button>'
	html += '<button type="button" class="lp-btn" onclick="document.getElementById(\'presetFileInput\').click()" title="Cargar preset desde archivo .json">Importar .json</button>'
	html += '<input type="file" id="presetFileInput" accept=".json" style="display:none" onchange="importPresetJSON(event)" />'
	html += '</span>'

	html += '<span class="lp-group">'
	html += '<button type="button" class="lp-btn lp-btn-primary" onclick="exportCSV(\'plotted\')">Descargar CSV (Graficado)</button>'
	html += '<button type="button" class="lp-btn" onclick="exportCSV(\'all\')">Descargar CSV (Log completo)</button>'
	html += '</span>'
	html += '</div>'

	// FILA 2: 3 desplegables unificados (Eje X, Eje Y1, Eje Y2) + Escalas Log + Grilla
	html += '<div class="lp-row">'
	html += '<span class="lp-group"><span class="lp-label">Eje X:</span> <select id="xaxis" onchange="onAxisDropdownChange(\'x\')">'
	html += '<option value="linenumber"' + (defaultX === "linenumber" ? " selected" : "") + '>Line number</option>'
	for (var i = 0; i < headers.length; i++) {
		var xSel = headers[i] === defaultX ? " selected" : ""
		html += '<option value="' + headers[i] + '"' + xSel + '>' + headers[i] + '</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group"><span class="lp-label">Eje Y1:</span> <select id="yaxis1" onchange="onAxisDropdownChange(\'y1\')">'
	html += '<option value="">Ninguno</option>'
	for (var i = 0; i < headers.length; i++) {
		var y1Sel = headers[i] === defaultY1 ? " selected" : ""
		html += '<option value="' + headers[i] + '"' + y1Sel + '>' + headers[i] + '</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group"><span class="lp-label">Eje Y2:</span> <select id="yaxis2" onchange="onAxisDropdownChange(\'y2\')">'
	html += '<option value="">Ninguno</option>'
	for (var i = 0; i < headers.length; i++) {
		html += '<option value="' + headers[i] + '">' + headers[i] + '</option>'
	}
	html += '</select></span>'

	html += '<label class="lp-chk"><input id="xlog" type="checkbox" onchange="updateChart()"> Log X</label>'
	html += '<label class="lp-chk"><input id="y1log" type="checkbox" onchange="updateChart()"> Log Y1</label>'
	html += '<label class="lp-chk"><input id="y2log" type="checkbox" onchange="updateChart()"> Log Y2</label>'
	html += '<label class="lp-chk"><input id="showgrid" type="checkbox" checked onchange="updateChart()"> Grilla</label>'
	html += '</div>'

	// FILA 3: Títulos de ejes y tamaños de fuente
	html += '<div class="lp-row">'
	html += '<span class="lp-group"><span class="lp-label">Título X:</span> <input id="customXTitle" type="text" size="13" placeholder="Por defecto" oninput="updateChart()" /></span>'
	html += '<span class="lp-group"><span class="lp-label">Título Y1:</span> <input id="customY1Title" type="text" size="13" placeholder="Por defecto" oninput="updateChart()" /></span>'
	html += '<span class="lp-group"><span class="lp-label">Título Y2:</span> <input id="customY2Title" type="text" size="13" placeholder="Por defecto" oninput="updateChart()" /></span>'

	html += '<span class="lp-group"><span class="lp-label">Fuente rótulos:</span> <select id="titleFontSize" onchange="updateChart()">'
	for (var tf = 0; tf < TITLE_FONT_SIZES.length; tf++) {
		var tfSel = TITLE_FONT_SIZES[tf] === 16 ? " selected" : ""
		html += '<option value="' + TITLE_FONT_SIZES[tf] + '"' + tfSel + '>' + TITLE_FONT_SIZES[tf] + ' px</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group"><span class="lp-label">Fuente números:</span> <select id="tickFontSize" onchange="updateChart()">'
	for (var kf = 0; kf < TICK_FONT_SIZES.length; kf++) {
		var kfSel = TICK_FONT_SIZES[kf] === 13 ? " selected" : ""
		html += '<option value="' + TICK_FONT_SIZES[kf] + '"' + kfSel + '>' + TICK_FONT_SIZES[kf] + ' px</option>'
	}
	html += '</select></span>'
	html += '</div>'

	// FILA 4: Nombres independientes de leyenda, posición/fuente de leyenda, tamaño de gráfico y PNG/JPG
	html += '<div class="lp-row">'
	html += '<span class="lp-group"><span class="lp-label">Leyenda Y1:</span> <input id="legendY1Text" type="text" size="12" placeholder="Columna Y1" oninput="updateChart()" /></span>'
	html += '<span class="lp-group"><span class="lp-label">Leyenda Y2:</span> <input id="legendY2Text" type="text" size="12" placeholder="Columna Y2" oninput="updateChart()" /></span>'

	html += '<span class="lp-group"><span class="lp-label">Pos. leyenda:</span> <select id="legendPos" onchange="updateChart()">'
	for (var lp = 0; lp < LEGEND_POSITIONS.length; lp++) {
		html += '<option value="' + LEGEND_POSITIONS[lp].value + '">' + LEGEND_POSITIONS[lp].label + '</option>'
	}
	html += '</select>'

	html += '<select id="legendFontSize" onchange="updateChart()" title="Tamaño fuente leyenda">'
	for (var lf = 0; lf < LEGEND_FONT_SIZES.length; lf++) {
		var lfSel = LEGEND_FONT_SIZES[lf] === 13 ? " selected" : ""
		html += '<option value="' + LEGEND_FONT_SIZES[lf] + '"' + lfSel + '>' + LEGEND_FONT_SIZES[lf] + ' px</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group"><span class="lp-label">Tamaño:</span> <select id="plotSize" onchange="updateChart()">'
	for (var s = 0; s < SIZE_OPTIONS.length; s++) {
		var sel = s === 1 ? " selected" : ""
		html += '<option value="' + s + '"' + sel + '>' + SIZE_OPTIONS[s].label + '</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group">'
	html += '<button type="button" class="lp-btn" onclick="downloadPlotImage(\'png\')">PNG</button>'
	html += '<button type="button" class="lp-btn" onclick="downloadPlotImage(\'jpeg\')">JPG</button>'
	html += '</span>'
	html += '</div>'

	// FILA 5: Estilo de línea (Columna, Trazo, Color, Grosor) y Suavizado
	html += '<div class="lp-row">'
	html += '<span class="lp-group"><span class="lp-label">Estilo curva:</span> <select id="styleCol" onchange="syncStyleControls()">'
	for (var i = 0; i < headers.length; i++) {
		var stSel = headers[i] === defaultY1 ? " selected" : ""
		html += '<option value="' + headers[i] + '"' + stSel + '>' + headers[i] + '</option>'
	}
	html += '</select>'

	html += '<select id="styleDash" onchange="onCurveStyleChange()">'
	for (var dIdx = 0; dIdx < DASH_OPTIONS.length; dIdx++) {
		html += '<option value="' + DASH_OPTIONS[dIdx].value + '">' + DASH_OPTIONS[dIdx].label + '</option>'
	}
	html += '</select>'

	html += '<select id="styleColor" onchange="onCurveStyleChange()">'
	for (var c = 0; c < COLOR_OPTIONS.length; c++) {
		html += '<option value="' + COLOR_OPTIONS[c].value + '">' + COLOR_OPTIONS[c].label + '</option>'
	}
	html += '</select>'

	html += '<select id="styleWidth" onchange="onCurveStyleChange()">'
	for (var w = 0; w < WIDTH_OPTIONS.length; w++) {
		var wSel = WIDTH_OPTIONS[w] === 2 ? " selected" : ""
		html += '<option value="' + WIDTH_OPTIONS[w] + '"' + wSel + '>Grosor ' + WIDTH_OPTIONS[w] + ' px</option>'
	}
	html += '</select></span>'

	html += '<span class="lp-group"><span class="lp-label">Suavizado:</span> <select id="smoothMode" onchange="updateChart()">'
	html += '<option value="none">Desactivado</option>'
	html += '<option value="sg">Savitzky-Golay</option>'
	html += '<option value="ma">Promedio móvil</option>'
	html += '</select>'

	html += '<select id="smoothWindow" onchange="updateChart()">'
	for (var sw = 0; sw < SMOOTH_WINDOWS.length; sw++) {
		var swSel = SMOOTH_WINDOWS[sw] === 15 ? " selected" : ""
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
	refreshPresetSelect("")

	if (previousState) {
		applyStateObject(previousState, true)
	} else {
		syncStyleControls()
	}
}

function setContents(id, html) {
	document.getElementById(id).innerHTML = html
}

function addContent(id, html) {
	document.getElementById(id).innerHTML += html
}
