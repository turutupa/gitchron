import { useState } from "react";
import ReactCurse, { Text, useInput } from "react-curse";
import Calendar from "./src/Calendar";

const App = () => {
  const [counter, setCounter] = useState(0);

  useInput(
    (input) => {
      if (input === "q") ReactCurse.exit();
      else setCounter(counter + 1);
    },
    [counter]
  );

  return (
    <Text>
      <Calendar />
    </Text>
  );
};

ReactCurse.render(<App />);
