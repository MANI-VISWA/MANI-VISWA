import requests
import sys
import json
from datetime import datetime
import uuid

class QuickBillAPITester:
    def __init__(self, base_url="https://billcalc.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.created_ids = {
            'business': [],
            'products': [],
            'bills': []
        }

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        if headers is None:
            headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, dict) and 'id' in response_data:
                        print(f"   Response ID: {response_data['id']}")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {error_detail}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test the root API endpoint"""
        success, response = self.run_test(
            "Root API Endpoint",
            "GET",
            "",
            200
        )
        return success

    def test_business_info_operations(self):
        """Test business info CRUD operations"""
        print("\n📋 Testing Business Info Operations...")
        
        # Test creating business info
        business_data = {
            "id": str(uuid.uuid4()),
            "business_name": "Test Business Ltd",
            "address": "123 Test Street, Test City, 12345",
            "phone": "+1-555-0123",
            "email": "test@testbusiness.com",
            "logo_url": "https://example.com/logo.png"
        }
        
        success, response = self.run_test(
            "Create Business Info",
            "POST",
            "business",
            200,
            data=business_data
        )
        
        if success and response:
            self.created_ids['business'].append(response.get('id'))
        
        # Test getting business info
        success, response = self.run_test(
            "Get Business Info",
            "GET",
            "business",
            200
        )
        
        return success

    def test_product_operations(self):
        """Test product CRUD operations"""
        print("\n📦 Testing Product Operations...")
        
        # Test creating products
        products_data = [
            {
                "name": "Web Development Service",
                "description": "Custom website development",
                "default_rate": 5000.00,
                "category": "Services"
            },
            {
                "name": "Mobile App Development",
                "description": "iOS and Android app development",
                "default_rate": 8000.00,
                "category": "Services"
            },
            {
                "name": "Consultation",
                "description": "Technical consultation per hour",
                "default_rate": 150.00,
                "category": "Consultation"
            }
        ]
        
        created_products = []
        for i, product_data in enumerate(products_data):
            success, response = self.run_test(
                f"Create Product {i+1}",
                "POST",
                "products",
                200,
                data=product_data
            )
            
            if success and response:
                created_products.append(response)
                self.created_ids['products'].append(response.get('id'))
        
        # Test getting all products
        success, response = self.run_test(
            "Get All Products",
            "GET",
            "products",
            200
        )
        
        if success and response:
            print(f"   Found {len(response)} products")
        
        # Test deleting a product
        if created_products:
            product_id = created_products[0]['id']
            success, response = self.run_test(
                "Delete Product",
                "DELETE",
                f"products/{product_id}",
                200
            )
            if success:
                self.created_ids['products'].remove(product_id)
        
        return len(created_products) > 0

    def test_bill_operations(self):
        """Test bill CRUD operations"""
        print("\n🧾 Testing Bill Operations...")
        
        # First create a business info and product for the bill
        business_data = {
            "id": str(uuid.uuid4()),
            "business_name": "Invoice Test Co",
            "address": "456 Invoice Ave, Bill City, 67890",
            "phone": "+1-555-0456",
            "email": "billing@invoicetest.com"
        }
        
        product_data = {
            "name": "Test Service",
            "description": "Service for testing",
            "default_rate": 100.00
        }
        
        # Create business and product
        self.run_test("Create Business for Bill", "POST", "business", 200, data=business_data)
        product_success, product_response = self.run_test("Create Product for Bill", "POST", "products", 200, data=product_data)
        
        if product_success:
            self.created_ids['products'].append(product_response.get('id'))
        
        # Create bill data
        bill_data = {
            "business_info": business_data,
            "customer_info": {
                "name": "Test Customer",
                "address": "789 Customer Lane, Client City, 11111",
                "phone": "+1-555-0789",
                "email": "customer@testclient.com"
            },
            "items": [
                {
                    "id": str(uuid.uuid4()),
                    "product_name": "Test Service",
                    "description": "Testing service item",
                    "quantity": 2.0,
                    "rate": 100.00,
                    "amount": 200.00
                },
                {
                    "id": str(uuid.uuid4()),
                    "product_name": "Additional Service",
                    "description": "Extra testing service",
                    "quantity": 1.0,
                    "rate": 50.00,
                    "amount": 50.00
                }
            ],
            "subtotal": 250.00,
            "discount_percent": 10.0,
            "discount_amount": 25.00,
            "tax_percent": 18.0,
            "tax_amount": 40.50,
            "total": 265.50,
            "notes": "Test bill for API testing"
        }
        
        # Test creating bill
        success, response = self.run_test(
            "Create Bill",
            "POST",
            "bills",
            200,
            data=bill_data
        )
        
        created_bill_id = None
        if success and response:
            created_bill_id = response.get('id')
            self.created_ids['bills'].append(created_bill_id)
            print(f"   Bill Number: {response.get('bill_number')}")
            print(f"   Total: ₹{response.get('total')}")
        
        # Test getting all bills
        success, response = self.run_test(
            "Get All Bills",
            "GET",
            "bills",
            200
        )
        
        if success and response:
            print(f"   Found {len(response)} bills")
        
        # Test getting specific bill
        if created_bill_id:
            success, response = self.run_test(
                "Get Specific Bill",
                "GET",
                f"bills/{created_bill_id}",
                200
            )
            
            # Test updating bill
            updated_bill_data = bill_data.copy()
            updated_bill_data['notes'] = "Updated test bill"
            updated_bill_data['total'] = 300.00
            
            success, response = self.run_test(
                "Update Bill",
                "PUT",
                f"bills/{created_bill_id}",
                200,
                data=updated_bill_data
            )
        
        return created_bill_id is not None

    def test_calculation_accuracy(self):
        """Test calculation accuracy in bill creation"""
        print("\n🧮 Testing Calculation Accuracy...")
        
        # Test various calculation scenarios
        test_cases = [
            {
                "name": "Simple calculation",
                "items": [{"quantity": 2, "rate": 100}],
                "discount_percent": 0,
                "tax_percent": 18,
                "expected_subtotal": 200,
                "expected_total": 236
            },
            {
                "name": "With discount",
                "items": [{"quantity": 1, "rate": 1000}],
                "discount_percent": 10,
                "tax_percent": 18,
                "expected_subtotal": 1000,
                "expected_total": 1062
            },
            {
                "name": "Multiple items",
                "items": [
                    {"quantity": 2, "rate": 50},
                    {"quantity": 1, "rate": 100}
                ],
                "discount_percent": 5,
                "tax_percent": 18,
                "expected_subtotal": 200,
                "expected_total": 213.1
            }
        ]
        
        calculation_tests_passed = 0
        
        for i, test_case in enumerate(test_cases):
            items = []
            subtotal = 0
            
            for j, item_data in enumerate(test_case["items"]):
                item = {
                    "id": str(uuid.uuid4()),
                    "product_name": f"Test Item {j+1}",
                    "description": f"Test description {j+1}",
                    "quantity": item_data["quantity"],
                    "rate": item_data["rate"],
                    "amount": item_data["quantity"] * item_data["rate"]
                }
                items.append(item)
                subtotal += item["amount"]
            
            discount_amount = (subtotal * test_case["discount_percent"]) / 100
            taxable_amount = subtotal - discount_amount
            tax_amount = (taxable_amount * test_case["tax_percent"]) / 100
            total = taxable_amount + tax_amount
            
            bill_data = {
                "business_info": {
                    "id": str(uuid.uuid4()),
                    "business_name": "Calc Test Business",
                    "address": "Test Address",
                    "phone": "1234567890",
                    "email": "test@calc.com"
                },
                "customer_info": {
                    "name": "Calc Test Customer",
                    "address": "Customer Address",
                    "phone": "0987654321",
                    "email": "customer@calc.com"
                },
                "items": items,
                "subtotal": subtotal,
                "discount_percent": test_case["discount_percent"],
                "discount_amount": discount_amount,
                "tax_percent": test_case["tax_percent"],
                "tax_amount": tax_amount,
                "total": total
            }
            
            success, response = self.run_test(
                f"Calculation Test: {test_case['name']}",
                "POST",
                "bills",
                200,
                data=bill_data
            )
            
            if success and response:
                self.created_ids['bills'].append(response.get('id'))
                # Verify calculations
                if (abs(response.get('subtotal', 0) - test_case['expected_subtotal']) < 0.01 and
                    abs(response.get('total', 0) - test_case['expected_total']) < 0.1):
                    calculation_tests_passed += 1
                    print(f"   ✅ Calculation verified: Subtotal={response.get('subtotal')}, Total={response.get('total')}")
                else:
                    print(f"   ❌ Calculation mismatch: Expected total={test_case['expected_total']}, Got={response.get('total')}")
        
        return calculation_tests_passed == len(test_cases)

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Quick Bill Auto Calculate API Tests")
        print(f"Testing against: {self.base_url}")
        print("=" * 60)
        
        # Test basic connectivity
        root_success = self.test_root_endpoint()
        
        # Test business operations
        business_success = self.test_business_info_operations()
        
        # Test product operations
        product_success = self.test_product_operations()
        
        # Test bill operations
        bill_success = self.test_bill_operations()
        
        # Test calculation accuracy
        calc_success = self.test_calculation_accuracy()
        
        # Print final results
        print("\n" + "=" * 60)
        print("📊 TEST RESULTS SUMMARY")
        print("=" * 60)
        print(f"Total Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        print("\n🔍 Feature Test Results:")
        print(f"  Root API: {'✅ PASS' if root_success else '❌ FAIL'}")
        print(f"  Business Info: {'✅ PASS' if business_success else '❌ FAIL'}")
        print(f"  Product Management: {'✅ PASS' if product_success else '❌ FAIL'}")
        print(f"  Bill Operations: {'✅ PASS' if bill_success else '❌ FAIL'}")
        print(f"  Calculation Accuracy: {'✅ PASS' if calc_success else '❌ FAIL'}")
        
        # Print created resource IDs for reference
        print(f"\n📝 Created Resources:")
        print(f"  Business Profiles: {len(self.created_ids['business'])}")
        print(f"  Products: {len(self.created_ids['products'])}")
        print(f"  Bills: {len(self.created_ids['bills'])}")
        
        overall_success = all([root_success, business_success, product_success, bill_success, calc_success])
        
        if overall_success:
            print("\n🎉 ALL TESTS PASSED! API is working correctly.")
            return 0
        else:
            print("\n⚠️  SOME TESTS FAILED! Check the details above.")
            return 1

def main():
    tester = QuickBillAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())