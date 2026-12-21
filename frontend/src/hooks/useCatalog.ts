import { catalogApi } from "../api/catalog";
import { useQuery } from "./useQuery";

export const useCatalog = () => useQuery("catalog", () => catalogApi.get());
