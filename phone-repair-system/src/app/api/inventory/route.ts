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

    const items = await prisma.inventoryItem.findMany({
      include: {
        stockMovements: {
          take: 5,
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    // Check for low stock items
    const lowStockItems = items.filter(item => item.quantity <= item.minQuantity);

    return NextResponse.json({ items, lowStockItems });
  } catch (error) {
    console.error('Error fetching inventory:', error);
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

    const item = await prisma.inventoryItem.create({
      data: {
        name: data.name,
        category: data.category,
        sku: data.sku,
        quantity: parseInt(data.quantity) || 0,
        minQuantity: parseInt(data.minQuantity) || 5,
        costPrice: parseFloat(data.costPrice) || 0,
        sellingPrice: parseFloat(data.sellPrice) || 0,
        supplier: data.supplier || null,
        description: data.description || null,
      },
    });

    // Create initial stock movement
    if (item.quantity > 0) {
      await prisma.stockMovement.create({
        data: {
          itemId: item.id,
          type: 'IN',
          quantity: item.quantity,
          reason: 'Initial stock',
        },
      });
    }

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    console.error('Error creating inventory item:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const data = await request.json();

    const existingItem = await prisma.inventoryItem.findUnique({
      where: { id: data.id },
    });

    if (!existingItem) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.sku !== undefined) updateData.sku = data.sku;
    if (data.costPrice !== undefined) updateData.costPrice = parseFloat(data.costPrice);
    if (data.sellPrice !== undefined) updateData.sellingPrice = parseFloat(data.sellPrice);
    if (data.supplier !== undefined) updateData.supplier = data.supplier;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.minQuantity !== undefined) updateData.minQuantity = parseInt(data.minQuantity);

    // Handle quantity changes with stock movement
    if (data.quantity !== undefined) {
      const newQty = parseInt(data.quantity);
      const diff = newQty - existingItem.quantity;
      updateData.quantity = newQty;

      if (diff !== 0) {
        await prisma.stockMovement.create({
          data: {
            itemId: data.id,
            type: diff > 0 ? 'IN' : 'OUT',
            quantity: Math.abs(diff),
            reason: data.reason || 'Stock adjustment',
          },
        });
      }
    }

    const item = await prisma.inventoryItem.update({
      where: { id: data.id },
      data: updateData,
    });

    return NextResponse.json({ item });
  } catch (error) {
    console.error('Error updating inventory item:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser(request);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 });
    }

    await prisma.inventoryItem.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting inventory item:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
