
const axios = require("axios");

module.exports = async (req, res) => {
  try {
    const refresh_token = process.env.SPOTIFY_REFRESH_TOKEN;
    const client_id = process.env.SPOTIFY_CLIENT_ID;
    const client_secret = process.env.SPOTIFY_CLIENT_SECRET;

    if (!refresh_token || !client_id || !client_secret) {
      return res.status(400).json({
        error: "Missing Spotify environment variables"
      });
    }

    const response = await axios.post(
      "https://accounts.spotify.com/api/token",
      new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token
      }).toString(),
      {
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(
              `${client_id}:${client_secret}`
            ).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded"
        }
      }
    );

    if (response.data.refresh_token) {
      console.log("Spotify returned a new refresh token.");
    }

    return res.status(200).json({
      access_token: response.data.access_token,
      expires_in: response.data.expires_in
    });

  } catch (error) {
  console.error("Spotify error status:", error?.response?.status);
  console.error("Spotify error data:", error?.response?.data);
  console.error("Spotify error message:", error.message);
  
  

  return res.status(500).json({
    error: "Failed to refresh Spotify user token",
    details: error?.response?.data || error.message
  });
}
};
