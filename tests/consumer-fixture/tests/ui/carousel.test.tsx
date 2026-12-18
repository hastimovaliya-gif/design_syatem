import { describe, expect, it } from "vitest";
import { render } from "../helpers/test-utils";
import { Carousel, CarouselContent, CarouselItem } from "@/components/ui/carousel";

describe("Carousel consumer contract", () => {
  it("exposes carousel semantics and the configured slide collection", () => {
    const { container } = render(
      <Carousel aria-label="Featured resources" opts={{ loop: false }}>
        <CarouselContent>
          <CarouselItem>Slide one</CarouselItem>
          <CarouselItem>Slide two</CarouselItem>
        </CarouselContent>
      </Carousel>
    );

    const carousel = container.querySelector('[data-slot="carousel"]');
    expect(carousel?.getAttribute("role")).toBe("region");
    expect(carousel?.getAttribute("aria-roledescription")).toBe("carousel");
    expect(carousel?.getAttribute("aria-label")).toBe("Featured resources");
    expect(container.querySelectorAll('[data-slot="carousel-item"]')).toHaveLength(2);
  });
});
