import {
    AbsoluteFill,
    Img,
    useVideoConfig,
    useCurrentFrame,
    interpolate,
} from "remotion";

const MemeSlide = ({ imageUrl, texts, textPositions }) => {
    const frame = useCurrentFrame();
    const { fps, durationInFrames } = useVideoConfig();

    // Transition animations
    const fadeInDuration = fps * 0.5;
    const fadeOutStartFrame = durationInFrames - (fps * 0.5);

    const opacity = interpolate(
        frame,
        [0, fadeInDuration, fadeOutStartFrame, durationInFrames],
        [0, 1, 1, 0],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );

    console.log("Text Positions:", textPositions); // Debugging

    return (
        <AbsoluteFill style={{ backgroundColor: "white", justifyContent: "center", alignItems: "center" }}>
            {/* Image Container */}
            <div
                style={{
                    position: "relative",
                    width: "100%", // Ensure the image doesn't touch edges
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <Img
                    src={imageUrl}
                    style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        opacity,
                    }}
                />

                {/* Meme Texts */}
                {texts.map((text, index) => {
                    const position = textPositions[index] || {}; // Ensure we handle missing positions

                    return (
                        <div
                            key={index}
                            style={{
                                position: "absolute",
                                top: position.top || "50%", // Default to center
                                left: position.left || "50%", // Default to center
                                transform: position.transform || "translate(-50%, -50%)",
                                color: "white",
                                fontSize: "24px",
                                fontWeight: "bold",
                                textShadow: "3px 3px 6px rgba(0, 0, 0, 0.9)",
                                textAlign: "center",
                                maxWidth: "80%", // Prevent text from exceeding image width
                                whiteSpace: "normal", // Allow line breaks
                                wordBreak: "break-word", // Prevent text overflow
                                padding: "10px",
                                backgroundColor: "rgba(0, 0, 0, 0.4)", // Optional: Adds contrast for visibility
                                borderRadius: "8px",
                                opacity,
                            }}
                        >
                            {text}
                        </div>
                    );
                })}
            </div>
        </AbsoluteFill>
    );
};

export const MemeVideo = ({ slides }) => {
    return (
        <AbsoluteFill style={{ backgroundColor: "black" }}>
            {slides.map((slide, index) => (
                <MemeSlide
                    key={index}
                    imageUrl={slide.imageUrl}
                    texts={slide.texts}
                    textPositions={slide.textPositions}
                />
            ))}
        </AbsoluteFill>
    );
};
