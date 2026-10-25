
const fs = require("fs");
const path = require("path");

const dataDir = __dirname;
const csvPath = path.join(dataDir, "hospital_directory.csv");
const outputPath = path.join(dataDir, "realHospitals.json");

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(value);
      if (row.some(cell => cell.trim() !== "")) rows.push(row);
      row = [];
      value = "";
    } else {
      value += ch;
    }
  }

  if (value !== "" || row.length > 0) {
    row.push(value);
    rows.push(row);
  }

  return rows;
}

const csv = fs.readFileSync(csvPath, "utf8");
const rows = parseCSV(csv);
const headers = rows.shift().map(h => h.trim().replace(/^\uFEFF/, ""));

function get(record, key) {
  return (record[key] || "").trim();
}

function clean(value) {
  return value && value !== "0" ? value : "";
}

const hospitals = rows.map(row => {
  const record = Object.fromEntries(
    headers.map((header, i) => [header, row[i] || ""])
  );

const coordinates = get(record, "Location_Coordinates").match(/-?\d+(?:\.\d+)?/g) || [];
const lat = coordinates.length >= 2 ? Number(coordinates[0]) : NaN;
const lng = coordinates.length >= 2 ? Number(coordinates[1]) : NaN;

  return {
    id: "directory-" + get(record, "Sr_No"),
    name: clean(get(record, "Hospital_Name")),
    address: clean(get(record, "Address_Original_First_Line")),
    area: clean(get(record, "Location")),
    city: clean(get(record, "Town")),
    district: clean(get(record, "District")),
    state: clean(get(record, "State")),
    pincode: clean(get(record, "Pincode")),
    phone: clean(get(record, "Telephone")),
    website: clean(get(record, "Website")),
    specialties: clean(get(record, "Specialties")),
    category: clean(get(record, "Hospital_Category")),
    careType: clean(get(record, "Hospital_Care_Type")),
    accreditation: clean(get(record, "Accreditation")),
    emergencyServices: clean(get(record, "Emergency_Services")),
    latitude: Number.isFinite(lat) && lat >= -90 && lat <= 90 ? lat : null,
    longitude: Number.isFinite(lng) && lng >= -180 && lng <= 180 ? lng : null,
    source: "Government hospital directory",
    pricesVerified: false
  };
}).filter(h => h.name && h.state);

fs.writeFileSync(outputPath, JSON.stringify(hospitals, null, 2));

console.log("Converted hospital records:", hospitals.length);
console.log("Output:", outputPath);
console.log("States found:", new Set(hospitals.map(h => h.state)).size);
