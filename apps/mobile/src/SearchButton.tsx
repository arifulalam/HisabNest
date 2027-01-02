import Tab from './Tab';

/** The bottom-bar item that opens search. */
export default function SearchButton({ onPress }: { onPress: () => void }) {
  return <Tab icon="🔍" label="Search" onPress={onPress} />;
}
