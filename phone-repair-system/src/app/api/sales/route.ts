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

    const sales = await prisma.sale.findMany({
      include: {
        customer: true,
        user: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ sales });
  } catch (error) {
    console.error('Error fetching sales:', error);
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

    // Parse items
    const items = typeof data.items === 'string' ? JSON.parse(data.items) : data.items;
    
    // Calculate totals
    const subtotal = items.reduce((sum: number, item: any) => {
      return sum + (parseFloat(item.price) * parseInt(item.quantity));
    }, 0);
    
    const taxRate = data.taxRate || 0;
    const tax = subtotal * (taxRate / 100);
    const total = subtotal + tax;

    const sale = await prisma.sale.create({
      data: {
        invoiceNo,
        customerId: data.customerId || null,
        userId: user.id,
        items: JSON.stringify(items),
        subtotal,
        tax,
        total,
        paymentMethod: data.paymentMethod || 'CASH',
        paymentStatus: data.paymentStatus || 'PAID',
        notes: data.notes || null,
      },
      include: {
        customer: true,
        user: true,
      },
    });

    // Update inventory for sold items
    for (const item of items) {
      if (item.inventoryId) {
        await prisma.inventoryItem.update({
          where: { id: item.inventoryId },
          data: {
            quantity: {
              decrement: parseInt(item.quantity),
            },
          },
        });

        // Create stock movement record
        await prisma.stockMovement.create({
          data: {
            itemId: item.inventoryId,
            type: 'OUT',
            quantity: parseInt(item.quantity),
            reason: `Sale ${invoiceNo}`,
            referenceId: sale.id,
          },
        });
      }
    }

    return NextResponse.json({ sale }, { status: 201 });
  } catch (error) {
    console.error('Error creating sale:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
