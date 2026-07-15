import React from "react";
import { useNavigate } from "react-router-dom";
import "./Home.css";

function Home() {
  const navigate = useNavigate();

  return (
    <div className="home-container">
      <h1 className="home-title">⚡ Hydro-Spark ⚡</h1>
      <p className="home-subtitle">
        Smarter Solutions for Sustainable Rainwater Harvesting
      </p>

      <div
        onClick={() => navigate("/rain-estimator")}
        className="rain-card"
      >
        <h2 className="rain-card-title">💧 Rainwater Harvest Estimator</h2>
        <p className="rain-card-description">
          Quickly calculate roof area, rainfall, and get precise recommendations
          for tank size & recharge pit dimensions.
        </p>
        <button className="rain-button">Start Estimating</button>
      </div>
    </div>
  );
}

export default Home;
