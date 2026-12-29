
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.REACT_APP_CLOUDINARY_ID,
  api_key: process.env.CLOUDINARY_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
});

export default async function handler(req, res) {
  try {
    const { album, city } = req.query;

    let expression = "folder:gallery/*";

    if (album === "fav") {
      expression = "folder:gallery/* AND tags=favorite";
    } else if (album) {
      expression = `folder:gallery/${album}/*`;
    }

    if (city && city !== "all") {
      expression = `${expression} AND context.city:${city}`;
    }

    const result = await cloudinary.search
      .expression(expression)
      .with_field("context")
      .with_field("tags")
      .max_results(500)
      .execute();

    const grouped = {};

    result.resources.forEach((img) => {
      const folder = img.asset_folder;

      if (!folder || !folder.startsWith("gallery/")) return;

      const parts = folder.split("/");
      const albumName = parts[1];

      if (!albumName) return;

      if (!grouped[albumName]) {
        grouped[albumName] = {
          title: albumName
            .replace(/([a-z])([0-9])/i, "$1 $2")
            .replace(/\b\w/g, (l) => l.toUpperCase()),

          album: albumName,
          cover: img.public_id,
          photos: [],
        };
      }

      const context = img.context?.custom || img.context || {};

      // Extract coordinates from "latitude, longitude"
      const location = context.location || "";

      let latitude = null;
      let longitude = null;

      if (typeof location === "string") {
        const coordinates = location.split(",").map((value) => value.trim());

        if (coordinates.length === 2) {
          const lat = Number(coordinates[0]);
          const lng = Number(coordinates[1]);

          const validLocation =
            coordinates[0] !== "" &&
            coordinates[1] !== "" &&
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= -90 &&
            lat <= 90 &&
            lng >= -180 &&
            lng <= 180;

          if (validLocation) {
            latitude = lat;
            longitude = lng;
          }
        }
      }

      grouped[albumName].photos.push({
        src: img.public_id,
        caption: (context.caption || "").replace(/\\n/g, "\n"),
        spotify: context.alt || "",
        city: context.city || "",
        location,
        latitude,
        longitude,
        created_at: img.created_at || "",
        tags: context.tags || "",
        favorite: (img.tags || []).includes("favorite"),
      });
    });

        // Create Favorites album
    const favoritePhotos = result.resources
      .filter((img) => img.tags?.includes("favorite"))
      .map((img) => {
        // Find the photo object already created in its original album
        const folder = img.asset_folder;
        const albumName = folder.split("/")[1];

        return grouped[albumName]?.photos.find(
          (photo) => photo.src === img.public_id
        );
      })
      .filter(Boolean);

    if (favoritePhotos.length > 0) {
      grouped.fav = {
        title: "fav",
        album: "fav",
        cover: favoritePhotos[0].src,
        photos: favoritePhotos,
      };
    }

    console.log(grouped.fav);

    return res.status(200).json(Object.values(grouped));

  } catch (err) {
    console.error("Gallery API error:", err);

    return res.status(500).json({
      error: err.message,
    });
  }
}
