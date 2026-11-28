// import {
//     AbsoluteFill,
//     Img,
//     useVideoConfig,
//     useCurrentFrame,
//     interpolate,
//     Sequence,
// } from "remotion";
// import { useEffect, useState } from "react";
//
// // Image loading component with error handling
// // Replace the current LoadableImage component with this simpler version
// const LoadableImage = ({ src, style }) => {
//     return <Img src={src} style={style} />;
// };
//
// // Update the Slide component's caption styling to be more TikTok-like
// const Slide = ({ imageUrl, caption }) => {
//     const frame = useCurrentFrame();
//     const { fps, durationInFrames } = useVideoConfig();
//
//     // Transition timings
//     const fadeInDuration = fps * 0.5;
//     const fadeOutStartFrame = durationInFrames - (fps * 0.5);
//
//     // Calculate opacity for smooth fades
//     const opacity = interpolate(
//         frame,
//         [0, fadeInDuration, fadeOutStartFrame, durationInFrames],
//         [0, 1, 1, 0],
//         {
//             extrapolateLeft: 'clamp',
//             extrapolateRight: 'clamp',
//         }
//     );
//
//     // Subtle zoom effect
//     const scale = interpolate(
//         frame,
//         [0, durationInFrames],
//         [1.03, 1],
//         {
//             extrapolateLeft: 'clamp',
//             extrapolateRight: 'clamp',
//         }
//     );
//
//     // Text animation timing
//     const textOpacity = interpolate(
//         frame,
//         [fps * 0.7, fps * 1.2, durationInFrames - (fps * 1.2), durationInFrames - (fps * 0.7)],
//         [0, 1, 1, 0],
//         {
//             extrapolateLeft: 'clamp',
//             extrapolateRight: 'clamp',
//         }
//     );
//
//     return (
//         <AbsoluteFill style={{ backgroundColor: "black" }}>
//             {/* Background image with subtle zoom */}
//             <div style={{
//                 width: "100%",
//                 height: "100%",
//                 overflow: "hidden",
//                 position: "absolute",
//             }}>
//                 <LoadableImage
//                     src={imageUrl}
//                     style={{
//                         width: "100%",
//                         height: "100%",
//                         objectFit: "cover",
//                         opacity,
//                         transform: `scale(${scale})`,
//                     }}
//                 />
//             </div>
//
//             {/* TikTok-style caption overlay */}
//             <div
//                 style={{
//                     position: "absolute",
//                     bottom: 40,
//                     width: "100%",
//                     padding: "0 5%",
//                     opacity: textOpacity,
//                 }}
//             >
//                 <div
//                     style={{
//                         color: "white",
//                         padding: "10px",
//                         fontSize: "36px",
//                         fontWeight: "bold",
//                         textAlign: "center",
//                         textShadow: "2px 2px 4px rgba(0, 0, 0, 0.8)",
//                         lineHeight: "1.2",
//                         fontFamily: "Arial, sans-serif"
//                     }}
//                 >
//                     {caption}
//                 </div>
//             </div>
//         </AbsoluteFill>
//     );
// };
//
// // Main video component with non-overlapping slides
// export const DynamicSlidesVideo = ({ slides, fps = 30 }) => {
//     // Calculate exact slide duration
//     const slideDuration = fps * 5; // 5 seconds per slide
//
//     // Create a sequence for each slide with NO OVERLAP
//     // The key is to use discrete sequences with exact frame calculations
//     return (
//         <AbsoluteFill style={{ backgroundColor: "black" }}>
//             {slides.map((slide, index) => {
//                 // Calculate the exact start frame for this slide
//                 const startFrame = index * slideDuration;
//
//                 return (
//                     <Sequence
//                         key={index}
//                         from={startFrame}
//                         durationInFrames={slideDuration}
//                         // Important: Make sure each sequence is fully contained
//                         name={`Slide ${index + 1}`}
//                     >
//                         <Slide
//                             imageUrl={slide.imageUrl}
//                             caption={slide.caption}
//                         />
//                     </Sequence>
//                 );
//             })}
//         </AbsoluteFill>
//     );
// };