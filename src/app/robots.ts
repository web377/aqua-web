import type { MetadataRoute } from "next";
import { reglasRobots } from "@/lib/seo/rastreo";

export default function robots(): MetadataRoute.Robots {
  return reglasRobots();
}
