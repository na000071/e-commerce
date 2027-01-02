import { FakeStripe } from "./fake-stripe";

const [port, webhookUrl] = process.argv.slice(2);
new FakeStripe(Number(port), webhookUrl).start().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
