import { useState } from "react";
import type { Place } from "../types/venue";
import { searchPlaces } from "../utils/places";

interface PlaceSearchProps {
  places: Place[];
  kinds: Place["kind"][];
  placeholder: string;
  onPick: (place: Place) => void;
  excludeId?: string; // e.g. the destination, can't start where you're going
  autoFocus?: boolean;
  className?: string;
}

// used for the main directory search and for picking a start point
export function PlaceSearch({
  places,
  kinds,
  placeholder,
  onPick,
  excludeId,
  autoFocus,
  className = "",
}: PlaceSearchProps) {
  const [query, setQuery] = useState("");
  const results = searchPlaces(places, query, kinds).filter((p) => p.id !== excludeId);

  const pick = (p: Place) => {
    setQuery("");
    onPick(p);
  };

  return (
    <div className={`place-search ${className}`}>
      <input
        type="search"
        value={query}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && results[0]) pick(results[0]);
          if (e.key === "Escape") setQuery("");
        }}
      />
      {query.trim() && (
        <ul className="place-results">
          {results.length === 0 && <li className="empty">No matches</li>}
          {results.map((p) => (
            <li key={p.id}>
              <button onClick={() => pick(p)}>
                <span>{p.name}</span>
                <small>
                  {" "}{p.kind === "entrance" ? "Entrance" : p.category} - {p.floor}
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
