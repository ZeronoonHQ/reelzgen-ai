import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';

const MemeVideoComposition = ({ slides }) => {
  const { imageUrl, texts, textPositions } = slides[0]; // Assuming a single slide for now

  return (
    <AbsoluteFill className="flex items-center justify-center bg-black">
      {/* Background Blur to Fill Empty Space */}
      <Img
        src={imageUrl.startsWith('http') ? imageUrl : staticFile(imageUrl)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover', // Fill the screen
          filter: 'blur(20px)', // Blur effect
          opacity: 0.6, // Dimmed for better contrast
          position: 'absolute',
        }}
      />

      {/* Main Image - Aspect Ratio Preserved */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          width: '100%',
          height: '100%',
          position: 'absolute',
        }}
      >
        <Img
          src={imageUrl.startsWith('http') ? imageUrl : staticFile(imageUrl)}
          style={{
            maxWidth: '100%', 
            maxHeight: '100%',
            objectFit: 'contain', // Ensures aspect ratio is maintained
          }}
        />
      </div>

      {/* Overlay Texts */}
      {texts.map((text, index) => (
        <div
          key={index}
          style={{
            position: 'absolute',
            top: textPositions[index].top,
            left: textPositions[index].left,
            transform: textPositions[index].transform,
            fontSize: '14px',
            fontWeight: 'bold',
            color: 'white',
            textAlign: 'center',
            textShadow: "3px 3px 6px rgba(0, 0, 0, 0.9)",
            maxWidth: "80%", // Prevent text from exceeding image width
            whiteSpace: "normal", // Allow line breaks
            wordBreak: "break-word", // Prevent text overflow
            padding: "10px",
            backgroundColor: "rgba(0, 0, 0, 0.4)", // Optional: Adds contrast for visibility
            borderRadius: "8px",
          }}
        >
          {text}
        </div>
      ))}
    </AbsoluteFill>
  );
};

export default MemeVideoComposition;
