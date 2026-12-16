# LAMMPS Log Plotter (Extended)

A browser-based tool for parsing, visualizing, smoothing, and exporting thermodynamic data from **LAMMPS** log files—running 100% client-side with no data uploaded to external servers.

* **Try the extended version:** [thegf1.github.io/LAMMPSLogPlotter](https://thegf1.github.io/LAMMPSLogPlotter/)
* **Original version:** [andeplane.github.io/LAMMPSLogPlotter](https://andeplane.github.io/LAMMPSLogPlotter/) ([Source repository](https://github.com/andeplane/LAMMPSLogPlotter))

---

## Features

* **Multi-Run Log Parsing & Clean CSV Export:** Automatically extracts numeric thermodynamic blocks from LAMMPS `log.*` files (including files with hundreds or thousands of consecutive `run` blocks sharing the same `thermo_style`), stripping out input commands and MPI status messages. Export either the **currently plotted series** (including custom aliases and smoothed columns) or the **entire cleaned dataset** as a `.csv` file.
* **Dual Y-Axes & Logarithmic Scales:** Plot multiple properties against any X-axis column (or line number), assign a **secondary right-hand Y-axis** linked to the same X-axis, and independently toggle **linear or logarithmic scales** (`Log X`, `Log Y`, `Log Y2`) for semilog and log-log visualizations.
* **Custom Aliases, Axis Titles & Typography:** Rename any variable with a custom **alias** (applied automatically to legends, axis titles, and CSV headers), override X/Y/Y2 axis labels (with support for Unicode characters and HTML tags such as `<sub>` and `<sup>`), and adjust font sizes for axis titles, tick labels, and legends.
* **Curve Styling & Layout Control:** Customize line colors and stroke widths per variable, toggle background gridlines, choose from multiple canvas resolutions (`640×420` up to `1400×750`), and place the legend outside the plot area, inside any corner, or hide it completely.
* **Built-in Smoothing Filters:** Apply **Savitzky-Golay** (quadratic) or **Moving Average** smoothing with selectable window sizes (`5` to `201` points), displayed either alongside semi-transparent raw data or on its own.
* **Reusable Style Presets:** Save complete visualization configurations in your browser to reproduce identical figures across simulation sweeps (e.g., different temperatures or pressures), and **export/import presets as `.json` files** to share with collaborators.
* **High-Resolution Image Export & Live Statistics:** Export figures directly as `2×` scaled **PNG** or **JPG** images, and inspect live `Mean` and `Stddev` values that dynamically update when zooming into a specific X-axis range.

## Credits & License

Originally created by **Anders Hafreager** and **Henrik Sveinsson** (University of Oslo).  
Extended with custom styling, dual-axis support, smoothing, presets, and CSV export by **Federico Cartellone**.

Distributed under the **GNU General Public License v3.0 (GPL-3.0)** — see the [LICENSE](LICENSE) file for details.
