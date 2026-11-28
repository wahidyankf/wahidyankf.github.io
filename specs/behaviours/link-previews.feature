Feature: Link previews

  As a person sharing a link to wahidyankf-web
  I want every page to describe itself to link-preview cards and search results
  So that a shared link shows the right address, title, description, and image

  Background:
    Given the app is running

  # Behaviour: GH-016
  Scenario: Every page carries the metadata that link previews read
    When a link-preview crawler reads a page of the site
    Then the page names https://wahidyankf.com as its canonical address
    And the page carries its own title and a description
    And the page carries a preview image for link cards
