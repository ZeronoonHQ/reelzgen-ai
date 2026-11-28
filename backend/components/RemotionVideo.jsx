// RemotionVideo.jsx
import {
    AbsoluteFill,
    Img,
    useVideoConfig,
    useCurrentFrame,
    interpolate,
    Sequence,
} from "remotion";

// Image loading component with error handling
const LoadableImage = ({ src, style }) => {
    return <Img src={src} style={style} />;
};

// Slide component with larger captions for viral reels
const Slide = ({ imageUrl, caption }) => {
    const frame = useCurrentFrame();
    const { fps, durationInFrames } = useVideoConfig();

    // Transition timings
    const fadeInDuration = fps * 0.5;
    const fadeOutStartFrame = durationInFrames - (fps * 0.5);

    // Calculate opacity for smooth fades
    const opacity = interpolate(
        frame,
        [0, fadeInDuration, fadeOutStartFrame, durationInFrames],
        [0, 1, 1, 0],
        {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
        }
    );

    // Subtle zoom effect
    const scale = interpolate(
        frame,
        [0, durationInFrames],
        [1.05, 1],  // Slightly more pronounced zoom
        {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
        }
    );

    // Text animation timing - enter sooner, stay longer
    const textOpacity = interpolate(
        frame,
        [fps * 0.5, fps * 0.8, durationInFrames - (fps * 0.8), durationInFrames - (fps * 0.5)],
        [0, 1, 1, 0],
        {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
        }
    );

    // Text animation for viral effect
    const textScale = interpolate(
        frame,
        [fps * 0.5, fps * 1.2],
        [0.8, 1],
        {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
        }
    );

    return (
        <AbsoluteFill style={{ backgroundColor: "black" }}>
            {/* Background image with subtle zoom */}
            <div style={{
                width: "100%",
                height: "100%",
                overflow: "hidden",
                position: "absolute",
            }}>
                <LoadableImage
                    src={imageUrl}
                    style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        opacity,
                        transform: `scale(${scale})`,
                    }}
                />
            </div>

            {/* Viral reel-style caption overlay */}
            <div
                style={{
                    position: "absolute",
                    bottom: 80,  // Positioned higher
                    width: "100%",
                    padding: "0 5%",
                    opacity: textOpacity,
                    transform: `scale(${textScale})`,
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                }}
            >
                <div
                    style={{
                        color: "white",
                        padding: "15px 20px",
                        fontSize: "64px",  // MUCH larger text
                        fontWeight: "800", // Extra bold
                        textAlign: "center",
                        textShadow: "3px 3px 6px rgba(0, 0, 0, 0.9)", // Stronger shadow
                        lineHeight: "1.1",
                        fontFamily: "Arial, sans-serif",
                        maxWidth: "90%",
                        // Adding some viral reel styling
                        backgroundColor: "rgba(0, 0, 0, 0.4)",
                        borderRadius: "15px",
                    }}
                >
                    {caption}
                </div>
            </div>
        </AbsoluteFill>
    );
};

// Modified to accept slides directly for consistency with the Composition defaultProps
export const DynamicSlidesVideo = ({ slides, slideCount }) => {
    console.log("Received slides in DynamicSlidesVideo:", slides);
    console.log("Received slideCount:", slideCount);

    if (!slides || slides.length === 0) {
        console.log("No slides received!");
    }

    const { fps } = useVideoConfig();

    // Handle case where slides might not be passed or is empty
    const slidesToRender = slides || [];

    // Calculate slide duration
    const slideDuration = fps * 5; // 5 seconds per slide

    console.log("Right Before Return");
    console.log(slidesToRender);

    return (
        <AbsoluteFill style={{ backgroundColor: "black" }}>
            {slidesToRender.map((slide, index) => {
                // Calculate the exact start frame for this slide
                const startFrame = index * slideDuration;

                return (
                    <Sequence
                        key={index}
                        from={startFrame}
                        durationInFrames={slideDuration}
                        name={`Slide ${index + 1}`}
                    >
                        <Slide
                            imageUrl={slide.imageUrl}
                            caption={slide.caption}
                        />
                    </Sequence>
                );
            })}
        </AbsoluteFill>
    );
};