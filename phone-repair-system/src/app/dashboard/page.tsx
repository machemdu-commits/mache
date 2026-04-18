'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthContext';
import DashboardLayout from '@/components/DashboardLayout';

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }

    fetch('/api/dashboard')
      .then((res) => res.json())
      .then((data) => {
        setStats(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, [user, router]);

  if (loading || !stats) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </DashboardLayout>
    );
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
    }).format(amount);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {/* Total Repairs */}
          <div className="rounded-lg bg-white p-6 shadow">
            <div className="flex items-center">
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-500">Total Repairs</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.stats.totalRepairs}</p>
                <p className="text-xs text-gray-400 mt-1">
                  Today: {stats.stats.todayRepairs} | This Month: {stats.stats.monthRepairs}
                </p>
              </div>
              <div className="text-4xl">🔧</div>
            </div>
          </div>

          {/* Revenue */}
          <div className="rounded-lg bg-white p-6 shadow">
            <div className="flex items-center">
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-500">Monthly Revenue</p>
                <p className="text-2xl font-semibold text-green-600">{formatCurrency(stats.stats.monthRevenue)}</p>
                <p className="text-xs text-gray-400 mt-1">
                  Today: {formatCurrency(stats.stats.todayRevenue)}
                </p>
              </div>
              <div className="text-4xl">💰</div>
            </div>
          </div>

          {/* Pending Repairs */}
          <div className="rounded-lg bg-white p-6 shadow">
            <div className="flex items-center">
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-500">Pending Repairs</p>
                <p className="text-2xl font-semibold text-orange-600">{stats.stats.pendingRepairs}</p>
                <p className="text-xs text-gray-400 mt-1">Awaiting attention</p>
              </div>
              <div className="text-4xl">⏳</div>
            </div>
          </div>

          {/* Completed */}
          <div className="rounded-lg bg-white p-6 shadow">
            <div className="flex items-center">
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-500">Completed</p>
                <p className="text-2xl font-semibold text-green-600">{stats.stats.completedRepairs}</p>
                <p className="text-xs text-gray-400 mt-1">Ready for collection</p>
              </div>
              <div className="text-4xl">✅</div>
            </div>
          </div>
        </div>

        {/* Low Stock Alert */}
        {stats.lowStockItems.length > 0 && (
          <div className="rounded-lg bg-red-50 p-6 shadow">
            <h2 className="text-lg font-semibold text-red-800 mb-3">⚠️ Low Stock Alert</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {stats.lowStockItems.map((item: any) => (
                <div key={item.id} className="bg-white rounded p-3">
                  <p className="font-medium text-gray-900">{item.name}</p>
                  <p className="text-sm text-gray-500">
                    Stock: <span className="text-red-600 font-semibold">{item.quantity}</span> / Min: {item.minQuantity}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Repairs */}
        <div className="rounded-lg bg-white p-6 shadow">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Repairs</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Ticket</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Device</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {stats.recentRepairs.map((repair: any) => (
                  <tr key={repair.id}>
                    <td className="px-4 py-2 text-sm font-medium text-primary-600">{repair.ticketId}</td>
                    <td className="px-4 py-2 text-sm text-gray-900">{repair.customer.name}</td>
                    <td className="px-4 py-2 text-sm text-gray-500">{repair.deviceBrand} {repair.deviceModel}</td>
                    <td className="px-4 py-2">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        repair.status === 'COMPLETED' ? 'bg-green-100 text-green-800' :
                        repair.status === 'REPAIRING' ? 'bg-blue-100 text-blue-800' :
                        repair.status === 'DIAGNOSING' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {repair.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-sm text-gray-500">
                      {new Date(repair.receivedDate).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
