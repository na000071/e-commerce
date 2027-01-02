import { expect, test } from "vitest";
import { productData, toScriptText } from "./structured-data";

const product = {
  slug: "black-soap",
  name: "Black soap",
  category: { slug: "hammam-bath", name: "Hammam bath" },
  description: "",
  ingredients: "",
  directions: "",
  images: [{ src: "/images/1", alt: "" }],
  variants: [
    { id: "1", name: "Small", priceCents: 1500, availability: "low_stock" as const },
    { id: "2", name: "Large", priceCents: 2505, availability: "out_of_stock" as const },
  ],
};
const noReviews = { average: null, count: 0, reviews: [] };

test("products are described with each size's price and stock", () => {
  const [described] = productData(product, noReviews, "https://shop.example")["@graph"];
  expect(described).toMatchObject({
    url: "https://shop.example/products/black-soap",
    image: ["https://shop.example/images/1"],
    offers: [
      { price: "15.00", priceCurrency: "CAD", availability: "https://schema.org/InStock" },
      { price: "25.05", availability: "https://schema.org/OutOfStock" },
    ],
  });
  // Nothing is claimed that the shop has not written or customers have not said.
  expect(described).not.toHaveProperty("description");
  expect(described).not.toHaveProperty("aggregateRating");
});

test("ratings appear once customers have left them, and their words cannot break out", () => {
  const review = { name: "Sara S.", rating: 4, title: null, body: "</script><script>alert(1)</script>", createdAt: new Date("2027-01-02") };
  const data = productData(product, { average: 4, count: 1, reviews: [review] }, "https://shop.example");
  expect(data["@graph"][0]).toMatchObject({
    aggregateRating: { ratingValue: "4.0", reviewCount: 1 },
    review: [{ author: { name: "Sara S." }, datePublished: "2027-01-02" }],
  });
  const text = toScriptText(data);
  expect(text).not.toContain("<");
  expect(JSON.parse(text)).toEqual(data);
});
