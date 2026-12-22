import { notFound } from "next/navigation";
import { Introduction, introductionMetadata, themes } from "../Introduction";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return themes.map(({ slug }) => ({ slug }));
}

async function getTheme({ params }: Props) {
  const { slug } = await params;
  return themes.find(item => item.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const theme = await getTheme(props);
  return { title: theme.name + " · " + introductionMetadata.title, description: theme.intro };
}

export default async function ThemePage(props: Props) {
  return <Introduction theme={await getTheme(props)} />;
}
