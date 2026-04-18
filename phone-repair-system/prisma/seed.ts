import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function seed() {
  console.log('Seeding database...');

  // Create admin user
  const hashedPassword = await bcrypt.hash('admin123', 10);
  
  await prisma.user.upsert({
    where: { email: 'admin@repair.com' },
    update: {},
    create: {
      email: 'admin@repair.com',
      password: hashedPassword,
      name: 'Admin User',
      role: Role.ADMIN,
    },
  });

  // Create technician user
  const techPassword = await bcrypt.hash('tech123', 10);
  
  await prisma.user.upsert({
    where: { email: 'tech@repair.com' },
    update: {},
    create: {
      email: 'tech@repair.com',
      password: techPassword,
      name: 'John Technician',
      role: Role.TECHNICIAN,
    },
  });

  // Create sales user
  const salesPassword = await bcrypt.hash('sales123', 10);
  
  await prisma.user.upsert({
    where: { email: 'sales@repair.com' },
    update: {},
    create: {
      email: 'sales@repair.com',
      password: salesPassword,
      name: 'Sarah Sales',
      role: Role.SALES,
    },
  });

  // Create sample customers
  await prisma.customer.createMany({
    data: [
      {
        name: 'Alice Johnson',
        phone: '0821234567',
        email: 'alice@example.com',
        address: '123 Main St, Cape Town',
      },
      {
        name: 'Bob Smith',
        phone: '0839876543',
        email: 'bob@example.com',
        address: '456 Oak Ave, Johannesburg',
      },
      {
        name: 'Carol White',
        phone: '0721112233',
        email: 'carol@example.com',
      },
    ],
  });

  // Create sample inventory items
  await prisma.inventoryItem.createMany({
    data: [
      {
        name: 'iPhone 13 Screen',
        category: 'SCREEN',
        sku: 'SCR-IP13-001',
        quantity: 10,
        minQuantity: 3,
        costPrice: 800,
        sellingPrice: 1500,
        supplier: 'Tech Supplies Co',
        description: 'Original quality replacement screen for iPhone 13',
      },
      {
        name: 'Samsung S21 Battery',
        category: 'BATTERY',
        sku: 'BAT-S21-001',
        quantity: 15,
        minQuantity: 5,
        costPrice: 250,
        sellingPrice: 550,
        supplier: 'Battery World',
        description: 'High capacity battery for Samsung Galaxy S21',
      },
      {
        name: 'USB-C Charging Port',
        category: 'CHARGING_PORT',
        sku: 'CHG-USBC-001',
        quantity: 20,
        minQuantity: 5,
        costPrice: 80,
        sellingPrice: 200,
        supplier: 'Parts Direct',
        description: 'Universal USB-C charging port',
      },
      {
        name: 'Phone Case - Clear',
        category: 'ACCESSORY',
        sku: 'ACC-CASE-001',
        quantity: 50,
        minQuantity: 10,
        costPrice: 30,
        sellingPrice: 99,
        supplier: 'Accessory Hub',
        description: 'Clear protective case - universal fit',
      },
      {
        name: 'Screen Protector',
        category: 'ACCESSORY',
        sku: 'ACC-PROT-001',
        quantity: 100,
        minQuantity: 20,
        costPrice: 15,
        sellingPrice: 50,
        supplier: 'Accessory Hub',
        description: 'Tempered glass screen protector',
      },
      {
        name: 'Precision Screwdriver Set',
        category: 'TOOL',
        sku: 'TOOL-SCR-001',
        quantity: 5,
        minQuantity: 2,
        costPrice: 200,
        sellingPrice: 450,
        supplier: 'Tool Masters',
        description: 'Professional precision screwdriver set for phone repair',
      },
      {
        name: 'Adhesive Strips',
        category: 'CONSUMABLE',
        sku: 'CONS-ADH-001',
        quantity: 200,
        minQuantity: 50,
        costPrice: 5,
        sellingPrice: 20,
        supplier: 'Parts Direct',
        description: 'Double-sided adhesive strips for screen replacement',
      },
    ],
  });

  // Create default settings
  await prisma.settings.create({
    data: {
      businessName: 'Phone Repair Pro',
      address: '123 Business Park, Tech Street',
      phone: '021 123 4567',
      email: 'info@phonerepairpro.co.za',
      currency: 'ZAR',
      taxRate: 15,
      terms: 'Payment is due upon collection. Warranty covers parts and labour for 30 days.',
    },
  });

  console.log('Seeding completed!');
  console.log('\nDefault users:');
  console.log('  Admin: admin@repair.com / admin123');
  console.log('  Technician: tech@repair.com / tech123');
  console.log('  Sales: sales@repair.com / sales123');
}

seed()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
