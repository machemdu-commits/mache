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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    
    const repair = await prisma.repair.findUnique({
      where: { id },
      include: {
        customer: true,
        assignedTo: true,
        logs: {
          include: { user: true },
          orderBy: { createdAt: 'desc' },
        },
        usedParts: {
          include: { item: true },
        },
        invoice: true,
      },
    });

    if (!repair) {
      return NextResponse.json({ error: 'Repair not found' }, { status: 404 });
    }

    return NextResponse.json({ repair });
  } catch (error) {
    console.error('Error fetching repair:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const data = await request.json();

    // Check for status change to create log entry
    const existingRepair = await prisma.repair.findUnique({ where: { id } });
    
    const updateData: any = {};
    if (data.status && data.status !== existingRepair?.status) {
      updateData.status = data.status;
      if (data.status === 'COMPLETED') {
        updateData.completedDate = new Date();
      }
    }
    if (data.estimatedCost !== undefined) {
      updateData.estimatedCost = parseFloat(data.estimatedCost);
    }
    if (data.finalCost !== undefined) {
      updateData.finalCost = parseFloat(data.finalCost);
    }
    if (data.notes !== undefined) {
      updateData.notes = data.notes;
    }
    if (data.assignedToId !== undefined) {
      updateData.assignedToId = data.assignedToId;
    }
    if (data.dueDate !== undefined) {
      updateData.dueDate = data.dueDate ? new Date(data.dueDate) : null;
    }

    const repair = await prisma.repair.update({
      where: { id },
      data: updateData,
      include: {
        customer: true,
        assignedTo: true,
      },
    });

    // Create log entry if status changed
    if (updateData.status) {
      await prisma.repairLog.create({
        data: {
          repairId: id,
          userId: user.id,
          action: 'STATUS_UPDATED',
          notes: `Status changed to ${updateData.status}`,
        },
      });
    }

    return NextResponse.json({ repair });
  } catch (error) {
    console.error('Error updating repair:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(request);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    
    await prisma.repair.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting repair:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
