import React, { useEffect, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  FeatureGroup,
  useMap
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { EditControl } from "react-leaflet-draw";
import "leaflet-draw/dist/leaflet.draw.css";
import { GeoSearchControl, OpenStreetMapProvider } from "leaflet-geosearch";
import "leaflet-geosearch/dist/geosearch.css";
import * as turf from "@turf/turf";
import "./RainEstimator.css";

function SearchBar() {
  const map = useMap();

  useEffect(() => {
    const provider = new OpenStreetMapProvider({
      params: {
        addressdetails: 1,
        countrycodes: "IN",
        format: "json"
      }
    });

    const searchControl = new GeoSearchControl({
      provider,
      style: "bar",
      autoClose: true,
      showMarker: false, // no marker
      showPopup: false,  // no popup
      retainZoomLevel: false,
      animateZoom: true,
      keepResult: true
    });

    map.addControl(searchControl);

    // Zoom to selected result
    map.on("geosearch/showlocation", (result) => {
      if (result?.location?.x && result?.location?.y) {
        map.setView([result.location.y, result.location.x], 18); // zoom in close
      }
    });

    return () => map.removeControl(searchControl);
  }, [map]);

  return null;
}


function RainEstimator() {
  const featureGroupRef = useRef(null);
  const [roofArea, setRoofArea] = useState(null);
  const [coords, setCoords] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  // New dropdown states
  const [roofType, setRoofType] = useState("concrete");
  const [storageType, setStorageType] = useState("tank");

  // Runoff coefficients
  const runoffCoefficients = {
    concrete: 0.85,
    tile: 0.75,
    sheet: 0.7,
    katcha: 0.5
  };

  // When rooftop is drawn
  const handleCreated = (e) => {
    const layer = e.layer;
    const geojson = layer.toGeoJSON();
    const areaSqM = turf.area(geojson);

    const centroid = turf.center(geojson).geometry.coordinates;
    setCoords({ lat: centroid[1], lon: centroid[0] });

    setRoofArea(areaSqM.toFixed(2));
    setResults(null);
  };

  // Fetch rainfall + calculate
  const handleResults = async () => {
    if (!roofArea || !coords) {
      alert("Please draw your rooftop first!");
      return;
    }

    setLoading(true);
    let annualRainfall = null;

    try {
      const response = await fetch(
        `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=PRECTOTCORR&community=RE&longitude=${coords.lon}&latitude=${coords.lat}&format=JSON`
      );
      const data = await response.json();

      if (data?.properties?.parameter?.PRECTOTCORR) {
        const monthly = data.properties.parameter.PRECTOTCORR; // mm/day
        const daysInMonth = {
          JAN: 31, FEB: 28, MAR: 31, APR: 30,
          MAY: 31, JUN: 30, JUL: 31, AUG: 31,
          SEP: 30, OCT: 31, NOV: 30, DEC: 31
        };

        let totalYear = 0;
        for (const month in daysInMonth) {
          if (monthly[month] !== undefined) {
            totalYear += Number(monthly[month]) * daysInMonth[month];
          }
        }
        annualRainfall = totalYear.toFixed(0); // mm/year
      }
    } catch (err) {
      console.error("Rainfall API error:", err);
    }

    if (!annualRainfall || isNaN(annualRainfall)) annualRainfall = 1000;

    // Apply formula
    const runoff = runoffCoefficients[roofType] || 0.8;
    const harvestedLiters =
      roofArea * annualRainfall * runoff * 0.001; // L/year

    let output = {
      roofArea,
      annualRainfall,
      harvestedLiters: harvestedLiters.toFixed(0)
    };

    if (storageType === "tank") {
      output.tankSize = harvestedLiters.toFixed(0) + " L";
    } else {
      // Recharge pit calculation
      const volume = harvestedLiters / 1000; // m³
      const depth = 2; // fixed
      const area = volume / depth;
      const side = Math.sqrt(area).toFixed(2);
      output.pitDims = `${side} m × ${side} m × ${depth} m`;
    }

    setResults(output);
    setLoading(false);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#2c5364",
        padding: "20px",
        color: "white",
        display: "flex",
        flexDirection: "column",
        alignItems: "center"
      }}
    >
      <h2 style={{ textAlign: "center", marginBottom: "15px" }}>
        💧 Rainwater Harvest Estimator
      </h2>

      {/* Roof Type Selection */}
      <div style={{ marginBottom: "10px" }}>
        <label>🏠 Roof Type: </label>
        <select
          value={roofType}
          onChange={(e) => setRoofType(e.target.value)}
          style={{ padding: "5px", borderRadius: "6px", marginLeft: "10px" }}
        >
          <option value="concrete">Concrete</option>
          <option value="tile">Tile</option>
          <option value="sheet">Sheet/Metal</option>
          <option value="katcha">Katcha</option>
        </select>
      </div>

      {/* Storage Type Selection */}
      <div style={{ marginBottom: "15px" }}>
        <label>📦 Storage Type: </label>
        <select
          value={storageType}
          onChange={(e) => setStorageType(e.target.value)}
          style={{ padding: "5px", borderRadius: "6px", marginLeft: "10px" }}
        >
          <option value="tank">Storage Tank</option>
          <option value="pit">Recharge Pit</option>
        </select>
      </div>

      <MapContainer
        center={[20.5937, 78.9629]}
        zoom={5}
        style={{
          height: "500px",
          width: "100%",
          borderRadius: "12px",
          boxShadow: "0 6px 12px rgba(0,0,0,0.5)"
        }}
      >
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          attribution="Tiles © Esri"
        />
        <TileLayer
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
          attribution="Labels © Esri"
          pane="overlayPane"
        />
        <SearchBar />
        <FeatureGroup ref={featureGroupRef}>
          <EditControl
            position="topright"
            draw={{
              rectangle: true,
              polygon: true,
              circle: false,
              marker: false,
              polyline: false,
              circlemarker: false
            }}
            edit={{ remove: true }}
            onCreated={handleCreated}
          />
        </FeatureGroup>
      </MapContainer>

      <div style={{ textAlign: "center", marginTop: "20px" }}>
        <button
          onClick={handleResults}
          disabled={loading}
          style={{
            background: "linear-gradient(135deg, #1e3c72, #2a5298)",
            color: "white",
            padding: "15px 30px",
            borderRadius: "10px",
            border: "none",
            cursor: "pointer",
            fontSize: "18px",
            boxShadow: "0px 6px 12px rgba(0,0,0,0.3)"
          }}
        >
          {loading ? "⏳ Fetching Rainfall..." : "📊 Show Results"}
        </button>
      </div>

      {results && (
        <div
          style={{
            marginTop: "20px",
            padding: "20px",
            background: "rgba(0,0,0,0.6)",
            borderRadius: "12px",
            width: "40%",
            maxWidth: "1200px",
            marginLeft: "auto",
            marginRight: "auto",
            boxShadow: "0 6px 12px rgba(0,0,0,0.4)",
            textAlign: "center"
          }}
        >
          <h3 style={{ marginBottom: "10px", color: "#4FC3F7" }}>Results</h3>
          <p>🏠 Roof Area: <b>{results.roofArea} m²</b></p>
          <p>🌧 Annual Rainfall: <b>{results.annualRainfall} mm/year</b></p>
          <p>💧 Estimated Harvested Water: <b>{results.harvestedLiters} L/year</b></p>

          {storageType === "tank" && (
            <p>🛢 Recommended Tank Size: <b>{results.tankSize}</b></p>
          )}
          {storageType === "pit" && (
            <p>⚡ Recharge Pit Dimensions: <b>{results.pitDims}</b></p>
          )}
        </div>
      )}
    </div>
  );
}

export default RainEstimator;
