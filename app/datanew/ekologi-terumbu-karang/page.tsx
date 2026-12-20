import EcologyPage, { type EcologyPageProps } from "../EcologyPage";

export default function TerumbuKarangPage(props: EcologyPageProps) {
  return (
    <EcologyPage ecosystem="Terumbu Karang" searchParams={props.searchParams} />
  );
}
