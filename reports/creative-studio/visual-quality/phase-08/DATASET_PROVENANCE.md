# Dataset provenance

The documented chart uses the Our World in Data grapher export `solar-energy-consumption.csv`, titled **Electricity generation from solar**, measured in terawatt-hours.

- Publisher/processor: Our World in Data
- Original providers named by metadata: Ember (2026), Energy Institute — Statistical Review of World Energy (2026), and Pinto et al. (2023)
- Source: <https://ourworldindata.org/grapher/solar-energy-consumption>
- Retrieved: 2026-12-02
- Usage basis recorded in project: OWID data license CC BY 4.0; original-provider attribution retained
- Original bytes: `data/owid-solar-electricity-generation.csv`
- Original SHA-256: `7e68148efb82fc512d597b301a428317a22b77a0f8bcd27b24f7e693e9a09c09`
- Metadata bytes: `data/owid-solar-electricity-generation.metadata.json`
- Transformation: select `Entity=World`, years 2021–2025; no arithmetic transformation
- Plotted values: 1053.99, 1333.12, 1664.14, 2142.65, 2778.64 TWh
- Axis: 0–3000 TWh

`test_phase08_dataset.js` independently reselects the five source rows, compares every plotted value, units, range, classification and source hash.
