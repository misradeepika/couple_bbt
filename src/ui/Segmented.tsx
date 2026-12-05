import { Pressable, Text, View } from "react-native";

export function Segmented(props: {
  options: Array<{ label: string; value: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        borderWidth: 1,
        borderColor: "#ddd",
        borderRadius: 10,
        overflow: "hidden"
      }}
    >
      {props.options.map((o, idx) => {
        const selected = o.value === props.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => props.onChange(o.value)}
            style={({ pressed }) => ({
              flex: 1,
              paddingVertical: 10,
              paddingHorizontal: 10,
              backgroundColor: selected
                ? "#2b6cb0"
                : pressed
                  ? "#f2f2f2"
                  : "white",
              borderRightWidth: idx === props.options.length - 1 ? 0 : 1,
              borderRightColor: "#ddd"
            })}
          >
            <Text
              style={{
                textAlign: "center",
                fontWeight: "700",
                color: selected ? "white" : "#222"
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}


