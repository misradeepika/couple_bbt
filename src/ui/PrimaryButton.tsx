import { Pressable, Text } from "react-native";

export function PrimaryButton(props: { title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? "#1f5a92" : "#2b6cb0",
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 10,
        alignItems: "center"
      })}
    >
      <Text style={{ color: "white", fontWeight: "700" }}>{props.title}</Text>
    </Pressable>
  );
}


