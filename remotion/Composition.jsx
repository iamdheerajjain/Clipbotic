import RemotionComposition from "../app/(main)/_components/RemotionComposition";

// Duration for the render is set once, on <Composition> in Root, from the same
// estimate the player and the videos list use. Nothing reports it back.
export const MyComposition = ({ videoData }) => (
  <RemotionComposition videoData={videoData} />
);
