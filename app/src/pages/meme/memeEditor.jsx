import React, { useState, useRef, useEffect } from "react";
import { Stage, Layer, Text, Image as KonvaImage } from "react-konva";
import html2canvas from "html2canvas";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile } from "@ffmpeg/util";

const ffmpeg = new FFmpeg();

const MemeEditor = () => {
  const [selectedMeme, setSelectedMeme] = useState("https://a.pinatafarm.com/600x908/de6a26a734/both-buttons-pressed.jpg");
  const [topText, setTopText] = useState("Top Text");
  const [bottomText, setBottomText] = useState("Bottom Text");
  const [image, setImage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const stageRef = useRef(null);

  useEffect(() => {
    const img = new window.Image();
    img.crossOrigin = "Anonymous";
    img.src = selectedMeme;
    img.onload = () => setImage(img);
  }, [selectedMeme]);

  useEffect(() => {
    const loadFFmpeg = async () => {
      if (!ffmpeg.loaded) {
        await ffmpeg.load();
      }
    };
    loadFFmpeg();
  }, []);

  const handleExport = async (type = "png") => {
    try {
      setIsLoading(true);
      setError(null);

      const stage = stageRef.current;
      const canvas = await html2canvas(stage.getStage().container(), { useCORS: true, scale: 2 });
      const imageDataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");

      if (type === "png") {
        link.href = imageDataUrl;
        link.download = "meme.png";
      } else if (type === "mp4") {
        const response = await fetch(imageDataUrl);
        const imageBlob = await response.blob();
        const imageFile = new File([imageBlob], "meme.png", { type: "image/png" });

        await ffmpeg.writeFile("meme.png", await fetchFile(imageFile));
        await ffmpeg.exec(["-framerate", "1", "-i", "meme.png", "-c:v", "libx264", "-t", "3", "-pix_fmt", "yuv420p", "meme.mp4"]);

        const mp4Data = await ffmpeg.readFile("meme.mp4");
        const mp4Blob = new Blob([mp4Data.buffer], { type: "video/mp4" });
        const mp4Url = URL.createObjectURL(mp4Blob);

        link.href = mp4Url;
        link.download = "meme.mp4";
      }

      link.click();
    } catch (err) {
      setError("Export failed: " + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center space-y-4 p-6">
      <Stage width={500} height={500} ref={stageRef}>
        <Layer>
          {image && <KonvaImage image={image} width={500} height={500} />}
          <Text text={topText} x={50} y={20} fontSize={40} fill="white" stroke="black" strokeWidth={2} />
          <Text text={bottomText} x={50} y={450} fontSize={40} fill="white" stroke="black" strokeWidth={2} />
        </Layer>
      </Stage>

      <div className="flex space-x-4">
        <button onClick={() => handleExport("png")} disabled={isLoading} className="bg-blue-500 text-white px-4 py-2 disabled:opacity-50">
          {isLoading ? "Exporting..." : "Export as PNG"}
        </button>
        <button onClick={() => handleExport("mp4")} disabled={isLoading} className="bg-red-500 text-white px-4 py-2 disabled:opacity-50">
          {isLoading ? "Exporting..." : "Export as MP4"}
        </button>
      </div>

      {error && <div className="text-red-500 mt-4">{error}</div>}
    </div>
  );
};

export default MemeEditor;
