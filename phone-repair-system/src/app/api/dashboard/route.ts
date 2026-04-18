import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/utils';

async function getCurrentUser(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;
  return prisma.user.findUnique({ where: { id: payload.id } });
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get dashboard statistics
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // Count repairs
    const totalRepairs = await prisma.repair.count();
    const todayRepairs = await prisma.repair.count({
      where: { receivedDate: { gte: today } },
    });
    const monthRepairs = await prisma.repair.count({
      where: { receivedDate: { gte: firstOfMonth } },
    });

    // Calculate revenue
    const completedRepairs = await prisma.repair.findMany({
      where: { status: { in: ['COMPLETED', 'COLLECTED'] } },
      select: { finalCost: true },
    });
    
    const invoices = await prisma.invoice.findMany({
      select: { total: true, createdAt: true },
    });

    const totalRevenue = completedRepairs.reduce((sum, r) => sum + r.finalCost, 0);
    
    const todayRevenue = invoices
      .filter(inv => new Date(inv.createdAt) >= today)
      .reduce((sum, inv) => sum + inv.total, 0);

    const monthRevenue = invoices
      .filter(inv => new Date(inv.createdAt) >= firstOfMonth)
      .reduce((sum, inv) => sum + inv.total, 0);

    // Status counts
    const pendingRepairs = await prisma.repair.count({
      where: { status: { in: ['RECEIVED', 'DIAGNOSING', 'REPAIRING'] } },
    });

    const completedCount = await prisma.repair.count({
      where: { status: 'COMPLETED' },
    });

    // Low stock items
    const lowStockItems = await prisma.inventoryItem.findMany({
      where: {
        quantity: {
          lte: prisma.inventoryItem.fields.minQuantity,
        },
      },
    });

    // Recent activity
    const recentRepairs = await prisma.repair.findMany({
      take: 5,
      include: {
        customer: {
          select: { name: true, phone: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Sales data for chart
    const sales = await prisma.sale.findMany({
      where: {
        createdAt: {
          gte: firstOfMonth,
        },
      },
      select: {
        total: true,
        createdAt: true,
      },
    });

    // Group sales by day
    const salesByDay: Record<string, number> = {};
    sales.forEach(sale => {
      const date = sale.createdAt.toISOString().split('T')[0];
      salesByDay[date] = (salesByDay[date] || 0) + sale.total;
    });

    const chartData = Object.entries(salesByDay).map(([date, amount]) => ({
      date,
      amount,
    })).slice(-7); // Last 7 days with data

    return NextResponse.json({
      stats: {
        totalRepairs,
        todayRepairs,
        monthRepairs,
        totalRevenue,
        todayRevenue,
        monthRevenue,
        pendingRepairs,
        completedRepairs: completedCount,
        lowStockCount: lowStockItems.length,
      },
      recentRepairs,
      chartData,
      lowStockItems,
    });
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
