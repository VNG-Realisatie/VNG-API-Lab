import React from "react";

// De iconen komen uit brand/iconen; de bestandsnaam is de servicenaam in kleine letters.
const iconen = import.meta.glob("../../brand/iconen/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

function zoekIcoon(naam) {
  const sleutel = naam.toLowerCase();
  return (
    iconen[`../../brand/iconen/${sleutel}.svg`] || iconen[`../../brand/iconen/mijn${sleutel}.svg`]
  );
}

/** Icoon van een MijnService, op naam ("MijnTaken" of "Taken"). Niets als er geen icoon is. */
export default function MijnIcoon({ naam, size = 24 }) {
  const src = zoekIcoon(naam);
  if (!src) return null;
  return <img className="mijn-icoon" src={src} alt="" width={size} height={size} />;
}
