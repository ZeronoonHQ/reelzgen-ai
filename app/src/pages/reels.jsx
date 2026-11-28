import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AI_PROXY_URL } from '@/config';


const ResultsPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Check both state and URL params
  const query = location.state?.query || new URLSearchParams(location.search).get("query");

  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!query) {
      navigate("/");  // Redirect if query is missing
      return;
    }

    const fetchImages = async () => {
      try {
        const response = await fetch(
          `${AI_PROXY_URL}/pexels/v1/search?query=${encodeURIComponent(query)}&per_page=6&orientation=square`
        );

        if (!response.ok) throw new Error("Failed to fetch images");

        const data = await response.json();
        setImages(data.photos);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchImages();
  }, [query, navigate]);

  return (
    <div className="p-6">
      <h1 className="text-2xl mb-4">Results for "{query}"</h1>

      {loading && <p>Loading images...</p>}
      {error && <p className="text-red-500">{error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {images.map((img) => (
          <div key={img.id} className="border rounded-lg overflow-hidden">
            <img src={img.src.medium} alt={img.photographer} className="w-full h-full object-cover" />
          </div>
        ))}
      </div>
    </div>
  );
};

export default ResultsPage;
