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

    const repairs = await prisma.repair.findMany({
      include: {
        customer: true,
        assignedTo: true,
        invoice: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ repairs });
  } catch (error) {
    console.error('Error fetching repairs:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const data = await request.json();
    
    // Generate ticket ID
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const ticketId = `REP-${year}${month}-${random}`;

    const repair = await prisma.repair.create({
      data: {
        ticketId,
        customerId: data.customerId,
        deviceBrand: data.deviceBrand,
        deviceModel: data.deviceModel,
        imei: data.imei || null,
        password: data.password || null,
        problemDesc: data.problemDesc,
        accessories: data.accessories || null,
        assignedToId: data.assignedToId || null,
        status: data.status || 'RECEIVED',
        estimatedCost: parseFloat(data.estimatedCost) || 0,
        finalCost: parseFloat(data.finalCost) || 0,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        notes: data.notes || null,
        images: data.images || null,
      },
      include: {
        customer: true,
        assignedTo: true,
      },
    });

    // Create initial log entry
    await prisma.repairLog.create({
      data: {
        repairId: repair.id,
        userId: user.id,
        action: 'REPAIR_CREATED',
        notes: `Repair ticket ${ticketId} created`,
      },
    });

    return NextResponse.json({ repair }, { status: 201 });
  } catch (error) {
    console.error('Error creating repair:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
