import { Route, Routes } from "react-router-dom";
import { Home } from "@/pages/Home";
import { Medicines } from "@/pages/Medicines";
import { MedicineDetails } from "@/pages/MedicineDetails";
import { MedicineFormPage } from "@/pages/MedicineForm";
import { History } from "@/pages/History";
import { SettingsPage } from "@/pages/Settings";

/** Four primary sections only (§3.2). */
export function Router() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/medicines" element={<Medicines />} />
      <Route path="/medicines/new" element={<MedicineFormPage />} />
      <Route path="/medicines/:id" element={<MedicineDetails />} />
      <Route path="/medicines/:id/edit" element={<MedicineFormPage />} />
      <Route path="/history" element={<History />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
