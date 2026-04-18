import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyToken, generateInvoiceNo } from '@/lib/utils';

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

    const invoices = await prisma.invoice.findMany({
      include: {
        repair: {
          include: {
            customer: true,
          },
        },
        user: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ invoices });
  } catch (error) {
    console.error('Error fetching invoices:', error);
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
    
    // Generate invoice number
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const invoiceNo = `INV-${year}${month}-${random}`;

    const labourCost = parseFloat(data.labourCost) || 0;
    const partsCost = parseFloat(data.partsCost) || 0;
    const subtotal = labourCost + partsCost;
    const taxRate = data.taxRate || 0;
    const tax = subtotal * (taxRate / 100);
    const total = subtotal + tax;

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNo,
        repairId: data.repairId,
        userId: user.id,
        labourCost,
        partsCost,
        subtotal,
        tax,
        total,
        paymentStatus: data.paymentStatus || 'UNPAID',
        notes: data.notes || null,
        terms: data.terms || null,
      },
      include: {
        repair: {
          include: {
            customer: true,
            usedParts: {
              include: { item: true },
            },
          },
        },
        user: true,
      },
    });

    // Update repair final cost and status
    await prisma.repair.update({
      where: { id: data.repairId },
      data: {
        finalCost: total,
        status: 'COMPLETED',
      },
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (error) {
    console.error('Error creating invoice:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
