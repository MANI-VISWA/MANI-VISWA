from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Models for Bill Generation
class BusinessInfo(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    business_name: str
    address: str
    phone: str
    email: str
    logo_url: Optional[str] = None
    
class CustomerInfo(BaseModel):
    name: str
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None

class BillItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    product_name: str
    description: Optional[str] = None
    quantity: float
    rate: float
    amount: float

class Bill(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bill_number: str
    date: str
    due_date: Optional[str] = None
    business_info: BusinessInfo
    customer_info: CustomerInfo
    items: List[BillItem]
    subtotal: float
    discount_percent: float = 0
    discount_amount: float = 0
    tax_percent: float = 0
    tax_amount: float = 0
    total: float
    notes: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    status: str = "draft"  # draft, sent, paid

class BillCreate(BaseModel):
    business_info: BusinessInfo
    customer_info: CustomerInfo
    items: List[BillItem]
    subtotal: float
    discount_percent: float = 0
    discount_amount: float = 0
    tax_percent: float = 0
    tax_amount: float = 0
    total: float
    notes: Optional[str] = None
    due_date: Optional[str] = None

class Product(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: Optional[str] = None
    default_rate: float
    category: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ProductCreate(BaseModel):
    name: str
    description: Optional[str] = None
    default_rate: float
    category: Optional[str] = None

# Helper function to prepare data for MongoDB
def prepare_for_mongo(data):
    if isinstance(data, dict):
        return {k: prepare_for_mongo(v) for k, v in data.items()}
    elif isinstance(data, list):
        return [prepare_for_mongo(item) for item in data]
    elif hasattr(data, 'dict'):
        return prepare_for_mongo(data.dict())
    return data

# Bill Management Routes
@api_router.post("/bills", response_model=Bill)
async def create_bill(bill_data: BillCreate):
    try:
        # Generate bill number
        bill_count = await db.bills.count_documents({})
        bill_number = f"INV-{bill_count + 1:04d}"
        
        # Create bill object
        bill_dict = bill_data.dict()
        bill_dict['bill_number'] = bill_number
        bill_dict['date'] = datetime.now(timezone.utc).strftime('%Y-%m-%d')
        bill_obj = Bill(**bill_dict)
        
        # Save to database
        bill_mongo_data = prepare_for_mongo(bill_obj)
        await db.bills.insert_one(bill_mongo_data)
        
        return bill_obj
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error creating bill: {str(e)}")

@api_router.get("/bills", response_model=List[Bill])
async def get_bills():
    try:
        bills = await db.bills.find().sort("created_at", -1).to_list(100)
        return [Bill(**bill) for bill in bills]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching bills: {str(e)}")

@api_router.get("/bills/{bill_id}", response_model=Bill)
async def get_bill(bill_id: str):
    try:
        bill = await db.bills.find_one({"id": bill_id})
        if not bill:
            raise HTTPException(status_code=404, detail="Bill not found")
        return Bill(**bill)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching bill: {str(e)}")

@api_router.put("/bills/{bill_id}", response_model=Bill)
async def update_bill(bill_id: str, bill_data: BillCreate):
    try:
        existing_bill = await db.bills.find_one({"id": bill_id})
        if not existing_bill:
            raise HTTPException(status_code=404, detail="Bill not found")
        
        # Update bill
        bill_dict = bill_data.dict()
        bill_dict['id'] = bill_id
        bill_dict['bill_number'] = existing_bill['bill_number']
        bill_dict['date'] = existing_bill['date']
        bill_dict['created_at'] = existing_bill['created_at']
        bill_obj = Bill(**bill_dict)
        
        # Update in database
        bill_mongo_data = prepare_for_mongo(bill_obj)
        await db.bills.replace_one({"id": bill_id}, bill_mongo_data)
        
        return bill_obj
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error updating bill: {str(e)}")

# Product Management Routes
@api_router.post("/products", response_model=Product)
async def create_product(product_data: ProductCreate):
    try:
        product_obj = Product(**product_data.dict())
        product_mongo_data = prepare_for_mongo(product_obj)
        await db.products.insert_one(product_mongo_data)
        return product_obj
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error creating product: {str(e)}")

@api_router.get("/products", response_model=List[Product])
async def get_products():
    try:
        products = await db.products.find().sort("name", 1).to_list(100)
        return [Product(**product) for product in products]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching products: {str(e)}")

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str):
    try:
        result = await db.products.delete_one({"id": product_id})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Product not found")
        return {"message": "Product deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error deleting product: {str(e)}")

# Business Profile Routes
@api_router.post("/business", response_model=BusinessInfo)
async def save_business_info(business_data: BusinessInfo):
    try:
        business_mongo_data = prepare_for_mongo(business_data)
        await db.business_info.replace_one({"id": business_data.id}, business_mongo_data, upsert=True)
        return business_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error saving business info: {str(e)}")

@api_router.get("/business", response_model=List[BusinessInfo])
async def get_business_info():
    try:
        business_profiles = await db.business_info.find().to_list(10)
        return [BusinessInfo(**profile) for profile in business_profiles]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching business info: {str(e)}")

# Original test routes
@api_router.get("/")
async def root():
    return {"message": "Quick Bill Auto Calculate API"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()