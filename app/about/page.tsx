import { Introduction, introductionMetadata, themes } from "./Introduction";

export const metadata = introductionMetadata;

export default function AboutPage() {
  return <Introduction theme={themes[0]} />;
}
