// pages/video/[id].js
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function VideoResult() {
  const router = useRouter();
  const { id } = router.query;
  const [videoStatus, setVideoStatus] = useState('loading');
  const [videoUrl, setVideoUrl] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return;
    
    // Check if the video is ready
    const checkVideoStatus = async () => {
      try {
        // Simple check - see if the file exists
        const response = await fetch(`/videos/${id}/output.mp4`, { method: 'HEAD' });
        
        if (response.ok) {
          setVideoStatus('ready');
          setVideoUrl(`/videos/${id}/output.mp4`);
        } else {
          // If still processing, check again in 3 seconds
          setTimeout(checkVideoStatus, 3000);
        }
      } catch (err) {
        console.error('Error checking video status:', err);
        setError('Failed to load video');
        setVideoStatus('error');
      }
    };
    
    checkVideoStatus();
  }, [id]);

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">Your Video</h1>
      
      {videoStatus === 'loading' && (
        <div className="bg-gray-100 p-8 rounded-lg text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-xl">Your video is being generated...</p>
          <p className="text-gray-500 mt-2">This may take a few minutes depending on the length and complexity.</p>
        </div>
      )}
      
      {videoStatus === 'ready' && videoUrl && (
        <div>
          <div className="bg-black rounded-lg overflow-hidden mb-4">
            <video 
              src={videoUrl} 
              controls 
              className="w-full"
              poster="/video-poster.jpg"
            >
              Your browser does not support the video tag.
            </video>
          </div>
          
          <div className="flex flex-wrap gap-4">
            <a 
              href={videoUrl} 
              download
              className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Download Video
            </a>
            
            <Link href="/">
              <a className="px-5 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300">
                Create New Video
              </a>
            </Link>
          </div>
        </div>
      )}
      
      {videoStatus === 'error' && (
        <div className="bg-red-50 p-8 rounded-lg text-center">
          <p className="text-red-600 text-xl">{error || 'An error occurred while generating your video'}</p>
          <Link href="/">
            <a className="mt-4 inline-block px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              Try Again
            </a>
          </Link>
        </div>
      )}
    </div>
  );
}