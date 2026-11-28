import { AbsoluteFill, Img, staticFile, useVideoConfig, useCurrentFrame, interpolate, spring } from "remotion";

// Example captions for slides
const slidesData = [
    {
        image: staticFile("slides/slide1.jpg"),
        caption: "This is how I learned to code in 30 days 🔥"
    },
    {
        image: staticFile("slides/slide2.jpg"),
        caption: "Step 1: Practice every day 💻"
    },
    {
        image: staticFile("slides/slide3.jpg"),
        caption: "Step 3: Practice like hell 😈"
    },
];

// TikTok style caption component - updated to match typical TikTok format
const TikTokCaption = ({ text }) => {
    return (
        <div
            style={{
                position: "absolute",
                top: "50%", // Position in middle vertically
                left: 0,
                right: 0,
                padding: "0 20px",
                display: "flex",
                justifyContent: "center",
                zIndex: 10,
                transform: "translateY(-50%)", // Center vertically
            }}
        >
            <div
                style={{
                    backgroundColor: "white",
                    color: "black",
                    padding: "15px 20px",
                    borderRadius: 8,
                    fontSize: 28,
                    fontWeight: "bold",
                    textAlign: "center",
                    width: "90%",
                    maxWidth: 600,
                    fontFamily: "'Arial', sans-serif",
                    boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
                    lineHeight: 1.3,
                }}
            >
                {text}
            </div>
        </div>
    );
};

export const SlidesVideo = () => {
    const frame = useCurrentFrame();
    const { durationInFrames, fps } = useVideoConfig();

    const slides = slidesData.length > 0 ? slidesData : [{
        image: staticFile("slides/slide1.jpg"),
        caption: "Add your caption here"
    }];

    const slideDuration = durationInFrames / slides.length;

    return (
        <AbsoluteFill style={{ backgroundColor: "black", overflow: "hidden" }}>
            {slides.map((slide, index) => {
                const startFrame = index * slideDuration;
                const endFrame = startFrame + slideDuration;

                // Only render if this slide should be visible
                if (frame < startFrame - 10 || frame > endFrame + 10) return null;

                // Calculate slide position for sliding transition
                // Previous slide slides out to the left, new slide comes in from right
                const slidePosition = interpolate(
                    frame,
                    [startFrame - 10, startFrame + fps/2, endFrame - fps/2, endFrame + 10],
                    [100, 0, 0, -100],
                    {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                    }
                );

                // Calculate opacity timing
                const opacity = interpolate(
                    frame,
                    [startFrame, startFrame + fps/3, endFrame - fps/3, endFrame],
                    [0, 1, 1, 0],
                    {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                    }
                );

                // Caption animation - slight bounce when appearing
                const captionProgress = spring({
                    frame: frame - startFrame,
                    fps,
                    config: {
                        damping: 12,
                        mass: 0.5,
                    }
                });

                const captionOpacity = interpolate(
                    frame,
                    [startFrame, startFrame + 8, endFrame - 8, endFrame],
                    [0, 1, 1, 0],
                    {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                    }
                );

                // More dramatic caption scale animation
                const captionScale = interpolate(
                    captionProgress,
                    [0, 1],
                    [0.8, 1],
                    {
                        extrapolateLeft: "clamp",
                        extrapolateRight: "clamp",
                    }
                );

                return (
                    <div key={index} style={{ position: "absolute", width: "100%", height: "100%" }}>
                        <Img
                            src={slide.image}
                            style={{
                                position: "absolute",
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                                transform: `translateX(${slidePosition}%)`,
                                opacity,
                            }}
                        />

                        <div
                            style={{
                                position: "absolute",
                                width: "100%",
                                height: "100%",
                                opacity: captionOpacity,
                                transform: `scale(${captionScale})`,
                            }}
                        >
                            <TikTokCaption text={slide.caption} />
                        </div>
                    </div>
                );
            })}
        </AbsoluteFill>
    );
};