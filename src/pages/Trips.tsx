import { useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { useTranslation } from "react-i18next";

type TripApi = {
  id: number;
  rider?: { id: number; name: string | null } | null;
  driver?: { id: number; name: string | null } | null;
  fromAddress: string;
  toAddress: string;
  status: string;
  amountCents?: number | null;
  startTime?: string | null;
  endTime?: string | null;
  createdAt: string;
};

export default function Trips() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const { t } = useTranslation();
  const { data, isLoading, isError } = useQuery<TripApi[]>({
    queryKey: ["trips"],
    queryFn: async () => (await api.get("/trips")).data,
  });

  const fmtAmount = (cents?: number | null) =>
    typeof cents === "number" ? `฿${(cents / 100).toFixed(0)}` : "฿0";

  const rows = (data ?? []).map((t) => ({
    id: t.id,
    user: t.rider?.name ?? "-",
    driver: t.driver?.name ?? "-",
    from: t.fromAddress,
    to: t.toAddress,
    date: t.startTime ? new Date(t.startTime).toLocaleString() : new Date(t.createdAt).toLocaleString(),
    status: t.status,
    amount: fmtAmount(t.amountCents ?? 0),
  }));

  const filteredTrips = rows.filter((trip) => {
    const matchesSearch = 
      trip.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      trip.driver.toLowerCase().includes(searchTerm.toLowerCase()) ||
      trip.from.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || trip.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusVariant = (status: string) => {
    switch (status) {
      case "completed": return "success";
      case "in-progress": return "secondary";
      case "cancelled": return "destructive";
      default: return "outline";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "completed": return t("pages.trips.status.completed");
      case "in-progress": return t("pages.trips.status.inProgress");
      case "cancelled": return t("pages.trips.status.cancelled");
      default: return status;
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold">{t("pages.trips.title")}</h2>
          <p className="text-muted-foreground">{t("pages.trips.subtitle")}</p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <CardTitle>{t("pages.trips.cardTitle")}</CardTitle>
              <div className="flex gap-2">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder={t("pages.trips.filters.status") as string} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("pages.trips.filters.allStatus")}</SelectItem>
                    <SelectItem value="completed">{t("pages.trips.status.completed")}</SelectItem>
                    <SelectItem value="in-progress">{t("pages.trips.status.inProgress")}</SelectItem>
                    <SelectItem value="cancelled">{t("pages.trips.status.cancelled")}</SelectItem>
                  </SelectContent>
                </Select>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={t("pages.trips.searchPlaceholder")}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 w-64"
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading && <div className="text-sm text-muted-foreground">{t("pages.trips.loading")}</div>}
            {isError && <div className="text-sm text-destructive">{t("pages.trips.loadError")}</div>}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("pages.trips.table.tripId")}</TableHead>
                  <TableHead>{t("pages.trips.table.user")}</TableHead>
                  <TableHead>{t("pages.trips.table.driver")}</TableHead>
                  <TableHead>{t("pages.trips.table.route")}</TableHead>
                  <TableHead>{t("pages.trips.table.datetime")}</TableHead>
                  <TableHead>{t("pages.trips.table.amount")}</TableHead>
                  <TableHead>{t("pages.trips.table.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTrips.map((trip) => (
                  <TableRow key={trip.id}>
                    <TableCell className="font-medium">#{trip.id}</TableCell>
                    <TableCell>{trip.user}</TableCell>
                    <TableCell>{trip.driver}</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div className="font-medium">{trip.from}</div>
                        <div className="text-muted-foreground">→ {trip.to}</div>
                      </div>
                    </TableCell>
                    <TableCell>{trip.date}</TableCell>
                    <TableCell className="font-medium">{trip.amount}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(trip.status)}>
                        {getStatusLabel(trip.status)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
