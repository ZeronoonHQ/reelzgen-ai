// import {
//     AbsoluteFill,
//     Img,
//     useVideoConfig,
//     useCurrentFrame,
//     interpolate,
//     Sequence,
//     spring,
//     Audio
//   } from "remotion";
//
//   // This component will handle a single slide with image, caption and animations
//   const Slide = ({ imageUrl, caption, index, slideDuration }) => {
//     const frame = useCurrentFrame();
//     const { fps } = useVideoConfig();
//
//     // Calculate various animation timings
//     const slideProgress = frame / slideDuration;
//     const fadeInProgress = Math.min(1, frame / (fps * 0.5));
//     const fadeOutProgress = Math.max(0, Math.min(1, (frame - (slideDuration - fps * 0.5)) / (fps * 0.5)));
//
//     // Scale animation using spring
//     const scale = spring({
//       frame,
//       fps,
//       from: 1.1,
//       to: 1,
//       durationInFrames: slideDuration * 0.8
//     });
//
//     // Text animation timing
//     const textOpacity = interpolate(
//       frame,
//       [fps * 0.5, fps * 1, slideDuration - fps * 1, slideDuration - fps * 0.5],
//       [0, 1, 1, 0],
//       {
//         extrapolateLeft: 'clamp',
//         extrapolateRight: 'clamp',
//       }
//     );
//
//     const textY = interpolate(
//       frame,
//       [fps * 0.5, fps * 1.5],
//       [20, 0],
//       {
//         extrapolateLeft: 'clamp',
//         extrapolateRight: 'clamp',
//       }
//     );
//
//     return (
//       <AbsoluteFill style={{ backgroundColor: "black" }}>
//         {/* Background image with zoom effect */}
//         <Img
//           src={imageUrl}
//           style={{
//             position: "absolute",
//             width: "100%",
//             height: "100%",
//             objectFit: "cover",
//             opacity: interpolate(
//               frame,
//               [0, fps * 0.5, slideDuration - fps * 0.5, slideDuration],
//               [0, 1, 1, 0]
//             ),
//             transform: `scale(${scale})`,
//           }}
//         />
//
//         {/* Caption overlay */}
//         <div
//           style={{
//             position: "absolute",
//             bottom: 80,
//             width: "100%",
//             padding: "0 10%",
//             opacity: textOpacity,
//             transform: `translateY(${textY}px)`,
//           }}
//         >
//           <div
//             style={{
//               backgroundColor: "rgba(0, 0, 0, 0.6)",
//               color: "white",
//               padding: "20px",
//               borderRadius: "8px",
//               fontSize: "40px",
//               fontWeight: "bold",
//               textAlign: "center",
//             }}
//           >
//             {caption}
//           </div>
//         </div>
//       </AbsoluteFill>
//     );
//   };
//
//   // Main component that will render all slides
//   export const DynamicSlidesVideo = ({ slides, audioFiles = [] }) => {
//     const { durationInFrames, fps } = useVideoConfig();
//     const slideDuration = Math.floor(durationInFrames / slides.length);
//
//     return (
//       <AbsoluteFill style={{ backgroundColor: "black" }}>
//         {slides.map((slide, index) => {
//           const startFrame = index * slideDuration;
//
//           return (
//             <Sequence
//               key={index}
//               from={startFrame}
//               durationInFrames={slideDuration}
//             >
//               <Slide
//                 imageUrl={slide.imageUrl}
//                 caption={slide.caption}
//                 index={index}
//                 slideDuration={slideDuration}
//               />
//
//               {/* Optional: Add voiceover audio for this slide */}
//               {audioFiles[index] && (
//                 <Audio
//                   src={audioFiles[index]}
//                   startFrom={0}
//                   volume={1}
//                 />
//               )}
//             </Sequence>
//           );
//         })}
//       </AbsoluteFill>
//     );
//   };
//
//   // Config export for Remotion
//   export const RemotionVideo = {
//     // You can adjust these settings when needed
//     width: 1920,
//     height: 1080,
//     fps: 30,
//     durationInFrames: 30 * 5 * 3, // 5 seconds per slide x 3 slides default
//   };