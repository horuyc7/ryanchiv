import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";

import posthog from "posthog-js";
import L from "leaflet";
import { useEffect, useMemo, useState } from "react";

import "leaflet/dist/leaflet.css";
import "../css/PhotoMap.css";
import photoLocations from "../data/photoLocations.json";

delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "../pin.svg",
  iconUrl:
    "../pin.svg",
  shadowUrl: null,
  popupAnchor: [0, -20],
});

const CLOUD_NAME =
  import.meta.env?.VITE_CLOUDINARY_ID ||
  process.env.REACT_APP_CLOUDINARY_ID;

function buildCloudinaryUrl(publicId) {
  return `https://cloudinary.com{CLOUD_NAME}/image/upload/f_auto,q_auto,w_600/${publicId}`;
}

function FitBounds({ photos }) {
  const map = useMap();

  useEffect(() => {
    if (photos.length === 0) return;

    if (photos.length === 1) {
      map.setView([photos[0].latitude, photos[0].longitude], 14);
      return;
    }

    const bounds = photos.map((photo) => [
      photo.latitude,
      photo.longitude,
    ]);

    map.fitBounds(bounds, {
      padding: [50, 50],
      maxZoom: 15,
    });
  }, [photos, map]);

  return null;
}

export default function PhotoMap({
  album,
  onPhotoClick,
  getPhotoUrl,
}) {
  const [activePublicId, setActivePublicId] = useState(null);
  const [loadedIds, setLoadedIds] = useState({});

  useEffect(() => {
    setActivePublicId(null);
  }, [album]);

  const validPhotos = useMemo(() => {
    const normalizedAlbum =
      typeof album === "string" ? album.trim().toLowerCase() : "";

    return photoLocations
      .filter((photo) => {
        if (normalizedAlbum === "fav") {
          return photo.favorite === true;
        }

        if (!normalizedAlbum || normalizedAlbum === "all") {
          return true;
        }

        return (
          (photo.album || "").trim().toLowerCase() === normalizedAlbum
        );
      })
      .map((photo) => {
        if (typeof photo.location !== "string") return null;

        const parts = photo.location.split(",").map((val) => val.trim());

        if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

        const latitude = Number(parts[0]);
        const longitude = Number(parts[1]);

        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {
          return null;
        }

        return {
          ...photo,
          src: photo.public_id,
          caption: (photo.caption || "").replace(/\\n/g, "\n"),
          spotify: photo.alt || "",
          latitude,
          longitude,
        };
      })
      .filter(Boolean);
  }, [album]);

  const resolveImageUrl = (photo) => {
    if (typeof getPhotoUrl === "function") {
      return getPhotoUrl(photo);
    }
    return buildCloudinaryUrl(photo.public_id);
  };

  if (validPhotos.length === 0) {
    return (
      <div className="map-empty">
        <div>
          <div className="map-empty-icon">◎</div>
          <h3>No locations available</h3>
          <p>
            None of the photographs in this album
            contain GPS information.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="photo-map">
      <div className="photo-map-info">
        <span>{validPhotos.length} photo locations</span>
      </div>

      <MapContainer
        center={[
          validPhotos[0].latitude,
          validPhotos[0].longitude,
        ]}
        zoom={12}
        scrollWheelZoom={true}
        className="photo-map-container"
      >
        <TileLayer
          attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitBounds photos={validPhotos} />

        {validPhotos.map((photo, index) => (
          <Marker
            key={photo.public_id || index}
            position={[photo.latitude, photo.longitude]}
            eventHandlers={{
              click: () => {
                setActivePublicId(photo.public_id);

                posthog.capture("photo_map_marker_clicked", {
                  public_id: photo.public_id,
                  album: photo.album,
                  city: photo.city || "",
                  caption: photo.caption || "",
                  favorite: photo.favorite || false,
                });
              },
            }}
          >
            <Popup
              closeButton={false}
              eventHandlers={{
                remove: () => setActivePublicId(null),
              }}
            >
              <div className="map-photo-popup">
                {activePublicId === photo.public_id && (
                  <>
                    {!loadedIds[photo.public_id] && (
                      <div className="map-photo-loading">
                        {photo.caption || photo.city || "Loading..."}
                      </div>
                    )}
                    <img
                      src={resolveImageUrl(photo)}
                      alt={photo.caption || photo.city || "Photograph"}
                      className={loadedIds[photo.public_id] ? "is-loaded" : "is-loading"}
                      onLoad={() =>
                        setLoadedIds((prev) => ({ ...prev, [photo.public_id]: true }))
                      }
                      onClick={() => onPhotoClick?.(photo)}
                    />
                  </>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
