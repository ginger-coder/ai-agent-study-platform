export async function readServerSentEvents<T>({
  response,
  onEvent,
}: {
  response: Response;
  onEvent: (event: T) => void;
}) {
  if (!response.body) {
    throw new Error("响应中没有可读取的流式正文。");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });

    let boundaryIndex = buffer.indexOf("\n\n");
    while (boundaryIndex !== -1) {
      const chunk = buffer.slice(0, boundaryIndex);
      buffer = buffer.slice(boundaryIndex + 2);

      const dataLine = chunk
        .split("\n")
        .map((line) => line.trim())
        .find((line) => line.startsWith("data:"));

      if (dataLine) {
        const json = dataLine.replace(/^data:\s*/, "");
        if (json) {
          onEvent(JSON.parse(json) as T);
        }
      }

      boundaryIndex = buffer.indexOf("\n\n");
    }
  }
}
